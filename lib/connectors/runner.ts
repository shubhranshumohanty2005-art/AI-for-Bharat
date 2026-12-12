import type { ConnectorResult } from "@/lib/contracts";
import type {
  ConnectorLogEntry,
  ConnectorOptions,
  RetryOptions,
} from "@/lib/connectors/types";

export const DEFAULT_MIN_LATENCY_MS = 200;
export const DEFAULT_MAX_LATENCY_MS = 1200;
export const DEFAULT_FAIL_RATE = 0.03;
const MAX_LOG_BUFFER = 200;

const connectorLogBuffer: ConnectorLogEntry<unknown>[] = [];

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function recordConnectorLog<T>(entry: ConnectorLogEntry<T>): void {
  connectorLogBuffer.push(entry as ConnectorLogEntry<unknown>);
  if (connectorLogBuffer.length > MAX_LOG_BUFFER) {
    connectorLogBuffer.shift();
  }
}

export function getConnectorLogs(): ConnectorLogEntry<unknown>[] {
  return [...connectorLogBuffer];
}

export function clearConnectorLogs(): void {
  connectorLogBuffer.length = 0;
}

export async function executeConnectorCall<T>(
  name: string,
  work: () => T | Promise<T>,
  options?: ConnectorOptions
): Promise<ConnectorResult<T>> {
  const rng = options?.rng ?? Math.random;
  const minLatency = options?.minLatencyMs ?? DEFAULT_MIN_LATENCY_MS;
  const maxLatency = options?.maxLatencyMs ?? DEFAULT_MAX_LATENCY_MS;
  const failRate = options?.failRate ?? DEFAULT_FAIL_RATE;

  const latencyMs = options?.fastMode
    ? 0
    : Math.round(minLatency + rng() * Math.max(0, maxLatency - minLatency));

  if (latencyMs > 0) {
    await sleep(latencyMs);
  }

  const roll = rng();
  if (roll < failRate) {
    const failed: ConnectorResult<T> = {
      ok: false,
      error: `TRANSIENT_CONNECTOR_ERROR: Simulated failure for ${name}`,
      latencyMs,
      name,
    };
    return failed;
  }

  try {
    const data = await work();
    return {
      ok: true,
      data,
      latencyMs,
      name,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: message,
      latencyMs,
      name,
    };
  }
}

export async function runConnectorWithRetry<T>(
  operation: (attempt: number) => Promise<ConnectorResult<T>>,
  options?: RetryOptions
): Promise<ConnectorResult<T>> {
  const maxRetries = options?.maxRetries ?? 2;
  const retryDelayMs = options?.fastMode ? 0 : (options?.retryDelayMs ?? 50);
  const logger = options?.logger ?? recordConnectorLog;

  let cumulativeLatency = 0;
  let lastResult: ConnectorResult<T> | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const result = await operation(attempt);
    cumulativeLatency += result.latencyMs;
    const willRetry = !result.ok && attempt < maxRetries;

    logger({
      ...result,
      ts: new Date().toISOString(),
      attempt: attempt + 1,
      willRetry,
    });

    lastResult = {
      ...result,
      latencyMs: cumulativeLatency,
    };

    if (result.ok) {
      return lastResult;
    }

    if (willRetry) {
      await sleep(retryDelayMs);
    }
  }

  return (
    lastResult ?? {
      ok: false,
      error: "CONNECTOR_RETRY_EXHAUSTED",
      latencyMs: cumulativeLatency,
      name: "unknown",
    }
  );
}
