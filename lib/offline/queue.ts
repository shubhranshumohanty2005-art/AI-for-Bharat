import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export const OFFLINE_DB_NAME = "creditsetu-offline-v1";
export const OFFLINE_STORE_NAME = "mutations";
export const OFFLINE_LOCK_NAME = "creditsetu-offline-queue-flush";
export const OFFLINE_CHANNEL_NAME = "creditsetu-offline-sync";

export const MAX_ATTEMPTS = 8;
export const BACKOFF_BASE_MS = 1000;
export const BACKOFF_CAP_MS = 60000;

export type QueuedItemStatus = "pending" | "dead-letter";

export interface QueuedMutation {
  id: string;
  seq: number;
  url: string;
  method: string;
  body?: unknown;
  headers: Record<string, string>;
  idempotencyKey: string;
  dedupeKey: string;
  attempts: number;
  status: QueuedItemStatus;
  nextAttemptAt: number;
  lastError?: string;
  createdAt: number;
  updatedAt: number;
}

export interface EnqueueOptions {
  dedupe?: boolean;
  dedupeKey?: string;
  now?: number;
}

export interface FlushOptions {
  now?: number;
  forceIgnoreBackoff?: boolean;
  randomFn?: () => number;
  fetchImpl?: typeof fetch;
}

export interface FlushResult {
  sent: number;
  failed: number;
  deadLettered: number;
  skippedBecauseLocked: boolean;
}

export interface QueueCounts {
  pending: number;
  failed: number;
  total: number;
}

interface OfflineQueueDB extends DBSchema {
  mutations: {
    key: string;
    value: QueuedMutation;
    indexes: {
      "by-seq": number;
      "by-status": QueuedItemStatus;
    };
  };
}

interface StorageAdapter {
  getAll(): Promise<QueuedMutation[]>;
  put(item: QueuedMutation): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

const memoryMap = new Map<string, QueuedMutation>();
const listeners = new Set<() => void>();
let dbPromise: Promise<IDBPDatabase<OfflineQueueDB>> | null = null;
let lastSeq = 0;
let inProcessFlushPromise: Promise<FlushResult> | null = null;

const tabId = generateUuid();
let channel: BroadcastChannel | null = null;
let remoteLockHolder: { tabId: string; expiresAt: number } | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel(OFFLINE_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | { type: "QUEUE_UPDATED" }
        | { type: "LOCK_ACQUIRED"; tabId: string; expiresAt: number }
        | { type: "LOCK_RELEASED"; tabId: string }
        | undefined;
      if (!data) return;
      if (data.type === "QUEUE_UPDATED") {
        notifyLocalListeners();
      } else if (data.type === "LOCK_ACQUIRED" && data.tabId !== tabId) {
        remoteLockHolder = { tabId: data.tabId, expiresAt: data.expiresAt };
      } else if (
        data.type === "LOCK_RELEASED" &&
        remoteLockHolder?.tabId === data.tabId
      ) {
        remoteLockHolder = null;
      }
    };
  }
  return channel;
}

function notifyLocalListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

function notifyAll(): void {
  notifyLocalListeners();
  try {
    getChannel()?.postMessage({ type: "QUEUE_UPDATED" });
  } catch {
    // Ignore closed channel
  }
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // RFC 4122 v4 fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function stableStringify(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableStringify(record[k])}`)
    .join(",")}}`;
}

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined" && indexedDB !== null;
}

async function getDb(): Promise<IDBPDatabase<OfflineQueueDB> | null> {
  if (!isIndexedDbAvailable()) {
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB<OfflineQueueDB>(OFFLINE_DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(OFFLINE_STORE_NAME)) {
          const store = db.createObjectStore(OFFLINE_STORE_NAME, { keyPath: "id" });
          store.createIndex("by-seq", "seq");
          store.createIndex("by-status", "status");
        }
      },
    }).catch(() => {
      dbPromise = null;
      return null as unknown as IDBPDatabase<OfflineQueueDB>;
    });
  }
  const db = await dbPromise;
  return db ?? null;
}

const memoryAdapter: StorageAdapter = {
  async getAll() {
    return Array.from(memoryMap.values()).sort((a, b) => a.seq - b.seq);
  },
  async put(item) {
    memoryMap.set(item.id, { ...item, headers: { ...item.headers } });
  },
  async delete(id) {
    memoryMap.delete(id);
  },
  async clear() {
    memoryMap.clear();
  },
};

async function getAdapter(): Promise<StorageAdapter> {
  const db = await getDb();
  if (!db) {
    return memoryAdapter;
  }
  return {
    async getAll() {
      const items = await db.getAllFromIndex(OFFLINE_STORE_NAME, "by-seq");
      return items.sort((a, b) => a.seq - b.seq);
    },
    async put(item) {
      await db.put(OFFLINE_STORE_NAME, item);
    },
    async delete(id) {
      await db.delete(OFFLINE_STORE_NAME, id);
    },
    async clear() {
      await db.clear(OFFLINE_STORE_NAME);
    },
  };
}

/**
 * Exponential backoff with equal jitter:
 * base = 1000ms, cap = 60000ms.
 * Returns delay in [exp/2, min(cap, exp)] ms.
 */
export function calculateBackoffMs(
  attempts: number,
  randomFn: () => number = Math.random
): number {
  const exp = Math.min(
    BACKOFF_CAP_MS,
    BACKOFF_BASE_MS * 2 ** Math.max(0, attempts - 1)
  );
  const rand = Math.min(1, Math.max(0, randomFn()));
  const half = exp / 2;
  return Math.min(BACKOFF_CAP_MS, Math.round(half + rand * half));
}

function getHeaderCaseInsensitive(
  headers: Record<string, string>,
  target: string
): string | undefined {
  const lower = target.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return v;
    }
  }
  return undefined;
}

/**
 * Enqueue an API mutation for ordered offline-first delivery.
 * Automatically attaches a UUID Idempotency-Key and deduplicates identical pending requests.
 */
export async function enqueue(
  url: string,
  method: string,
  body?: unknown,
  headers: Record<string, string> = {},
  options: EnqueueOptions = {}
): Promise<QueuedMutation> {
  const adapter = await getAdapter();
  const normalizedMethod = method.toUpperCase();
  const now = options.now ?? Date.now();
  const dedupeKey =
    options.dedupeKey ?? `${normalizedMethod}:${url}:${stableStringify(body)}`;
  const shouldDedupe = options.dedupe !== false;

  const existing = await adapter.getAll();
  for (const item of existing) {
    if (item.seq > lastSeq) {
      lastSeq = item.seq;
    }
  }

  if (shouldDedupe) {
    const duplicate = existing.find(
      (item) => item.status === "pending" && item.dedupeKey === dedupeKey
    );
    if (duplicate) {
      return duplicate;
    }
  }

  const existingIdempotencyKey = getHeaderCaseInsensitive(headers, "Idempotency-Key");
  const idempotencyKey = existingIdempotencyKey ?? generateUuid();
  const mergedHeaders: Record<string, string> = {
    ...headers,
    "Idempotency-Key": idempotencyKey,
  };

  lastSeq += 1;
  const record: QueuedMutation = {
    id: generateUuid(),
    seq: lastSeq,
    url,
    method: normalizedMethod,
    body,
    headers: mergedHeaders,
    idempotencyKey,
    dedupeKey,
    attempts: 0,
    status: "pending",
    nextAttemptAt: 0,
    createdAt: now,
    updatedAt: now,
  };

  await adapter.put(record);
  notifyAll();
  return record;
}

async function withCrossTabLock<T>(
  fn: () => Promise<T>,
  onLocked: () => T
): Promise<T> {
  if (
    typeof navigator !== "undefined" &&
    navigator.locks &&
    typeof navigator.locks.request === "function"
  ) {
    return navigator.locks.request(
      OFFLINE_LOCK_NAME,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          return onLocked();
        }
        return fn();
      }
    );
  }

  // BroadcastChannel fallback lock check
  const now = Date.now();
  if (remoteLockHolder && remoteLockHolder.expiresAt > now) {
    return onLocked();
  }

  const ch = getChannel();
  try {
    ch?.postMessage({
      type: "LOCK_ACQUIRED",
      tabId,
      expiresAt: now + 30_000,
    });
  } catch {
    // Ignore channel errors
  }

  try {
    return await fn();
  } finally {
    try {
      ch?.postMessage({ type: "LOCK_RELEASED", tabId });
    } catch {
      // Ignore channel errors
    }
  }
}

async function runFlushInternal(options: FlushOptions = {}): Promise<FlushResult> {
  const adapter = await getAdapter();
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const randomFn = options.randomFn ?? Math.random;
  const items = await adapter.getAll();
  const pending = items
    .filter((item) => item.status === "pending")
    .sort((a, b) => a.seq - b.seq);

  let sent = 0;
  let failed = 0;
  let deadLettered = 0;
  let mutated = false;

  for (const item of pending) {
    const now = options.now ?? Date.now();
    if (!options.forceIgnoreBackoff && item.nextAttemptAt > now) {
      // Preserve strict FIFO ordering when head item is waiting for backoff
      break;
    }

    const requestHeaders: Record<string, string> = {
      ...item.headers,
      "Idempotency-Key": item.idempotencyKey,
    };

    let requestBody: BodyInit | undefined;
    if (item.body !== undefined) {
      if (typeof item.body === "string") {
        requestBody = item.body;
      } else {
        if (!getHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
          requestHeaders["Content-Type"] = "application/json";
        }
        requestBody = JSON.stringify(item.body);
      }
    }

    try {
      const response = await fetchImpl(item.url, {
        method: item.method,
        headers: requestHeaders,
        body: requestBody,
      });

      if (response.ok) {
        await adapter.delete(item.id);
        sent += 1;
        mutated = true;
        continue;
      }

      throw new Error(`HTTP ${response.status}`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      const nextAttempts = item.attempts + 1;
      mutated = true;

      if (nextAttempts >= MAX_ATTEMPTS) {
        await adapter.put({
          ...item,
          attempts: nextAttempts,
          status: "dead-letter",
          nextAttemptAt: 0,
          lastError: errorMessage,
          updatedAt: now,
        });
        deadLettered += 1;
        // Dead-lettered item is removed from active pending flow; continue to next item
        continue;
      }

      const backoffMs = calculateBackoffMs(nextAttempts, randomFn);
      await adapter.put({
        ...item,
        attempts: nextAttempts,
        status: "pending",
        nextAttemptAt: now + backoffMs,
        lastError: errorMessage,
        updatedAt: now,
      });
      failed += 1;
      // Preserve strict FIFO ordering on transient failures
      break;
    }
  }

  if (mutated) {
    notifyAll();
  }

  return {
    sent,
    failed,
    deadLettered,
    skippedBecauseLocked: false,
  };
}

/**
 * Flush pending offline mutations in strict FIFO order under a cross-tab lock.
 */
export async function flush(options: FlushOptions = {}): Promise<FlushResult> {
  if (inProcessFlushPromise) {
    return {
      sent: 0,
      failed: 0,
      deadLettered: 0,
      skippedBecauseLocked: true,
    };
  }

  const run = withCrossTabLock(
    () => runFlushInternal(options),
    () => ({
      sent: 0,
      failed: 0,
      deadLettered: 0,
      skippedBecauseLocked: true,
    })
  );

  inProcessFlushPromise = run;
  try {
    return await run;
  } finally {
    inProcessFlushPromise = null;
  }
}

/**
 * Reset all dead-letter items back to pending (attempts = 0) for manual retry.
 * Returns the number of items re-queued.
 */
export async function retryFailed(): Promise<number> {
  const adapter = await getAdapter();
  const items = await adapter.getAll();
  const deadLetters = items.filter((item) => item.status === "dead-letter");

  if (deadLetters.length === 0) {
    return 0;
  }

  const now = Date.now();
  for (const item of deadLetters) {
    await adapter.put({
      ...item,
      status: "pending",
      attempts: 0,
      nextAttemptAt: 0,
      lastError: undefined,
      updatedAt: now,
    });
  }

  notifyAll();
  return deadLetters.length;
}

export async function listQueue(): Promise<QueuedMutation[]> {
  const adapter = await getAdapter();
  return adapter.getAll();
}

export async function getQueueCounts(): Promise<QueueCounts> {
  const items = await listQueue();
  let pending = 0;
  let failed = 0;
  for (const item of items) {
    if (item.status === "pending") {
      pending += 1;
    } else if (item.status === "dead-letter") {
      failed += 1;
    }
  }
  return {
    pending,
    failed,
    total: items.length,
  };
}

export async function clearQueue(): Promise<void> {
  const adapter = await getAdapter();
  await adapter.clear();
  lastSeq = 0;
  notifyAll();
}

export function subscribeQueue(listener: () => void): () => void {
  getChannel();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
