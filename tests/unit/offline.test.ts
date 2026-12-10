import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BACKOFF_BASE_MS,
  BACKOFF_CAP_MS,
  MAX_ATTEMPTS,
  calculateBackoffMs,
  clearQueue,
  enqueue,
  flush,
  getQueueCounts,
  listQueue,
  retryFailed,
} from "@/lib/offline/queue";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("offline mutation queue", () => {
  beforeEach(async () => {
    await clearQueue();
  });

  it("flushes enqueued mutations in strict FIFO order and attaches UUID Idempotency-Key", async () => {
    const item1 = await enqueue("/api/consent", "POST", { step: 1 });
    const item2 = await enqueue("/api/profile/build", "POST", { step: 2 });
    const item3 = await enqueue("/api/referrals", "POST", { step: 3 });

    expect(item1.idempotencyKey).toMatch(UUID_REGEX);
    expect(item2.idempotencyKey).toMatch(UUID_REGEX);
    expect(item3.idempotencyKey).toMatch(UUID_REGEX);
    expect(item1.idempotencyKey).not.toBe(item2.idempotencyKey);

    const seen: Array<{ url: string; key: string | undefined; body: string | undefined }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string> | undefined;
      seen.push({
        url: String(input),
        key: headers?.["Idempotency-Key"],
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const result = await flush({ fetchImpl: fetchMock as unknown as typeof fetch });
    expect(result).toEqual({
      sent: 3,
      failed: 0,
      deadLettered: 0,
      skippedBecauseLocked: false,
    });

    expect(seen.map((s) => s.url)).toEqual([
      "/api/consent",
      "/api/profile/build",
      "/api/referrals",
    ]);
    expect(seen[0]?.key).toBe(item1.idempotencyKey);
    expect(seen[1]?.key).toBe(item2.idempotencyKey);
    expect(seen[2]?.key).toBe(item3.idempotencyKey);
    expect(await listQueue()).toEqual([]);
  });

  it("deduplicates identical active pending mutations regardless of key order", async () => {
    const first = await enqueue("/api/consent", "post", { b: 2, a: 1 });
    const second = await enqueue("/api/consent", "POST", { a: 1, b: 2 });

    expect(second.id).toBe(first.id);
    expect(second.idempotencyKey).toBe(first.idempotencyKey);

    const items = await listQueue();
    expect(items).toHaveLength(1);

    // Different payload or URL is NOT deduplicated
    const third = await enqueue("/api/consent", "POST", { a: 1, b: 3 });
    expect(third.id).not.toBe(first.id);
    expect(await listQueue()).toHaveLength(2);
  });

  it("calculates exponential backoff with jitter bounded by base 1000ms and cap 60000ms", () => {
    expect(BACKOFF_BASE_MS).toBe(1000);
    expect(BACKOFF_CAP_MS).toBe(60000);

    // Minimum jitter (rand = 0 -> exp/2) and maximum jitter (rand = 1 -> exp)
    expect(calculateBackoffMs(1, () => 0)).toBe(500);
    expect(calculateBackoffMs(1, () => 1)).toBe(1000);

    expect(calculateBackoffMs(2, () => 0)).toBe(1000);
    expect(calculateBackoffMs(2, () => 1)).toBe(2000);

    expect(calculateBackoffMs(4, () => 0)).toBe(4000);
    expect(calculateBackoffMs(4, () => 1)).toBe(8000);

    expect(calculateBackoffMs(7, () => 0)).toBe(30000);
    expect(calculateBackoffMs(7, () => 1)).toBe(60000);

    expect(calculateBackoffMs(12, () => 1)).toBe(60000);
  });

  it("moves item to dead-letter after MAX_ATTEMPTS (8) failures and preserves same Idempotency-Key across retries", async () => {
    expect(MAX_ATTEMPTS).toBe(8);
    const queued = await enqueue("/api/referrals", "POST", { caseId: "c1" });

    const observedKeys = new Set<string>();
    const failingFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string> | undefined;
      if (headers?.["Idempotency-Key"]) {
        observedKeys.add(headers["Idempotency-Key"]);
      }
      return new Response("Server Error", { status: 500 });
    });

    // Fail 7 times -> still pending
    for (let attempt = 1; attempt <= 7; attempt += 1) {
      const res = await flush({
        fetchImpl: failingFetch as unknown as typeof fetch,
        forceIgnoreBackoff: true,
        randomFn: () => 0.5,
      });
      expect(res.failed).toBe(1);
      expect(res.deadLettered).toBe(0);

      const [item] = await listQueue();
      expect(item?.status).toBe("pending");
      expect(item?.attempts).toBe(attempt);
      expect(item?.nextAttemptAt).toBeGreaterThan(0);
    }

    // 8th failure -> dead-letter
    const eighth = await flush({
      fetchImpl: failingFetch as unknown as typeof fetch,
      forceIgnoreBackoff: true,
    });
    expect(eighth.deadLettered).toBe(1);

    const [dead] = await listQueue();
    expect(dead?.status).toBe("dead-letter");
    expect(dead?.attempts).toBe(8);
    expect(observedKeys.size).toBe(1);
    expect(observedKeys.has(queued.idempotencyKey)).toBe(true);

    // Subsequent flush skips dead-letter items
    const afterDead = await flush({
      fetchImpl: failingFetch as unknown as typeof fetch,
      forceIgnoreBackoff: true,
    });
    expect(afterDead).toEqual({
      sent: 0,
      failed: 0,
      deadLettered: 0,
      skippedBecauseLocked: false,
    });
    expect(failingFetch).toHaveBeenCalledTimes(8);
  });

  it("supports manual retryFailed() to reset dead-letter items and deliver on next flush", async () => {
    await enqueue("/api/explain", "POST", { caseId: "c2" });

    const failingFetch = vi.fn(async () => {
      throw new TypeError("Network offline");
    });

    for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
      await flush({
        fetchImpl: failingFetch as unknown as typeof fetch,
        forceIgnoreBackoff: true,
      });
    }

    expect(await getQueueCounts()).toEqual({ pending: 0, failed: 1, total: 1 });

    const requeued = await retryFailed();
    expect(requeued).toBe(1);
    expect(await getQueueCounts()).toEqual({ pending: 1, failed: 0, total: 1 });

    const [resetItem] = await listQueue();
    expect(resetItem?.status).toBe("pending");
    expect(resetItem?.attempts).toBe(0);

    const successFetch = vi.fn(async () => new Response("{}", { status: 200 }));
    const res = await flush({ fetchImpl: successFetch as unknown as typeof fetch });
    expect(res.sent).toBe(1);
    expect(await getQueueCounts()).toEqual({ pending: 0, failed: 0, total: 0 });
  });

  it("prevents overlapping concurrent flushes via lock", async () => {
    await enqueue("/api/consent", "POST", { x: 1 });

    let releaseFetch!: () => void;
    let markStarted!: () => void;
    const fetchStarted = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const slowFetch = vi.fn(() => {
      markStarted();
      return new Promise<Response>((resolve) => {
        releaseFetch = () => resolve(new Response("{}", { status: 200 }));
      });
    });

    const firstFlush = flush({ fetchImpl: slowFetch as unknown as typeof fetch });
    const secondFlush = await flush({ fetchImpl: slowFetch as unknown as typeof fetch });

    expect(secondFlush.skippedBecauseLocked).toBe(true);
    await fetchStarted;
    releaseFetch();

    const firstResult = await firstFlush;
    expect(firstResult.skippedBecauseLocked).toBe(false);
    expect(firstResult.sent).toBe(1);
  });
});
