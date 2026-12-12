import { AsyncLocalStorage } from "node:async_hooks";
import { randomInt } from "node:crypto";
import { Redis } from "@upstash/redis";
import { after } from "next/server";

const NAMESPACE_PREFIX = "creditsetu:v1";
const MAX_MEMORY_ENTRIES = 500;
const MAX_RATE_BUCKETS = 5000;
const DEFAULT_REDIS_TIMEOUT_MS = 120;
const MIN_REDIS_TIMEOUT_MS = 50;
const MAX_REDIS_TIMEOUT_MS = 1000;
const FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 30_000;
const DEFAULT_TTL_SECONDS = 30;
const DEFAULT_L1_TTL_SECONDS = 10;
const MIN_TAG_INDEX_TTL_SECONDS = 300;
const MAX_SCAN_ITERATIONS = 20;

const INVALIDATE_TAG_LUA = `
local members = redis.call('SMEMBERS', KEYS[1])
if #members > 0 then
  for i = 1, #members, 500 do
    local chunk_end = math.min(i + 499, #members)
    redis.call('DEL', unpack(members, i, chunk_end))
  end
end
redis.call('DEL', KEYS[1])
return #members
`.trim();

const RATE_LIMIT_BATCH_LUA = `
local results = {}
for i = 1, #KEYS do
  local key = KEYS[i]
  local window_ms = tonumber(ARGV[(i - 1) * 2 + 1])
  local limit = tonumber(ARGV[(i - 1) * 2 + 2])
  local count = redis.call('INCR', key)
  if count == 1 then
    redis.call('PEXPIRE', key, window_ms)
    results[(i - 1) * 2 + 1] = count
    results[(i - 1) * 2 + 2] = window_ms
  elseif count > limit then
    local pttl = redis.call('PTTL', key)
    if pttl < 0 then
      redis.call('PEXPIRE', key, window_ms)
      pttl = window_ms
    end
    results[(i - 1) * 2 + 1] = count
    results[(i - 1) * 2 + 2] = pttl
  else
    results[(i - 1) * 2 + 1] = count
    results[(i - 1) * 2 + 2] = 0
  end
end
return results
`.trim();

export type CacheDriver = "redis" | "memory";
export type CircuitState = "closed" | "open" | "half-open";

export interface CacheHealthStatus {
  driver: CacheDriver;
  ok: boolean;
  latencyMs: number;
  hitRatio: number;
  circuit: CircuitState;
}

export interface CacheWrapOptions {
  tags?: string[];
  swrSeconds?: number;
  l1TtlSeconds?: number;
}

export interface RateLimitCounterResult {
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterSec: number;
}

export interface RateLimitBucketInput {
  bucketKey: string;
  limit: number;
  windowMs?: number;
}

export interface RateLimitBatchItemResult extends RateLimitCounterResult {
  bucketKey: string;
}

export interface ServerTimingSpan {
  name: string;
  durMs: number;
  desc?: string;
}

export class ServerTimer {
  readonly startedAt: number = performance.now();
  readonly spans: ServerTimingSpan[] = [];

  record(name: string, durMs: number, desc?: string): void {
    this.spans.push({
      name,
      durMs: Math.max(0, Number(durMs.toFixed(2))),
      ...(desc ? { desc } : {}),
    });
  }

  async measure<T>(
    name: string,
    fn: () => Promise<T>,
    desc?: string
  ): Promise<T> {
    const start = performance.now();
    try {
      return await fn();
    } finally {
      this.record(name, performance.now() - start, desc);
    }
  }

  toHeaderValue(includeTotal = true): string {
    const allSpans = [...this.spans];
    if (includeTotal && !allSpans.some((s) => s.name === "total")) {
      allSpans.push({
        name: "total",
        durMs: Math.max(
          0,
          Number((performance.now() - this.startedAt).toFixed(2))
        ),
      });
    }
    return allSpans
      .map((s) => {
        const base = `${s.name};dur=${s.durMs.toFixed(2)}`;
        return s.desc ? `${base};desc="${s.desc.replace(/"/g, "'")}"` : base;
      })
      .join(", ");
  }
}

const serverTimingStorage = new AsyncLocalStorage<ServerTimer>();

export function runWithServerTiming<T>(fn: (timer: ServerTimer) => T): T {
  const timer = new ServerTimer();
  return serverTimingStorage.run(timer, () => fn(timer));
}

export function recordServerTimingSpan(
  name: string,
  durMs: number,
  desc?: string
): void {
  serverTimingStorage.getStore()?.record(name, durMs, desc);
}

export function getServerTimingHeader(includeTotal = true): string | null {
  const timer = serverTimingStorage.getStore();
  return timer ? timer.toHeaderValue(includeTotal) : null;
}

export interface CacheClient {
  get<T>(key: string): Promise<T | null>;
  set<T>(
    key: string,
    value: T,
    ttlSeconds?: number,
    tags?: string[]
  ): Promise<void>;
  del(key: string): Promise<void>;
  invalidateTag(tag: string): Promise<void>;
  invalidatePrefix(prefix: string): Promise<void>;
  wrap<T>(
    key: string,
    ttlSeconds: number,
    fn: () => Promise<T>,
    options?: CacheWrapOptions
  ): Promise<T>;
  clearAll(): Promise<void>;
  getCacheHealth(): Promise<CacheHealthStatus>;
}

interface MemoryEntry {
  valueJson: string;
  expiresAt: number;
  tags: string[];
}

interface MemoryRateBucket {
  count: number;
  windowStartMs: number;
  windowMs: number;
}

interface SwrEnvelope<T> {
  __swr: true;
  data: T;
  softExpiresAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();
const memoryTagIndex = new Map<string, Set<string>>();
const memoryRateBuckets = new Map<string, MemoryRateBucket>();
const inflightWraps = new Map<string, Promise<unknown>>();

const cacheStats = {
  l1Hits: 0,
  l2Hits: 0,
  misses: 0,
  swrHits: 0,
};

let cachedRedisKey: string | null = null;
let cachedRedisClient: Redis | null = null;
let consecutiveRedisFailures = 0;
let circuitOpenUntilMs = 0;
let halfOpenProbeInFlight = false;
let outageLoggedForWindow = false;

export function cacheKey(scope: string, id: string): string {
  return `${NAMESPACE_PREFIX}:${scope}:${id}`;
}

function tagKey(tag: string): string {
  return `${NAMESPACE_PREFIX}:__tag:${tag}`;
}

function isCacheEnabled(): boolean {
  return process.env.CACHE_ENABLED !== "false";
}

function getDefaultTtlSeconds(): number {
  const parsed = Number(process.env.CACHE_DEFAULT_TTL_SECONDS ?? "");
  return Number.isFinite(parsed) && parsed > 0
    ? Math.floor(parsed)
    : DEFAULT_TTL_SECONDS;
}

function getRedisTimeoutMs(): number {
  const parsed = Number(process.env.REDIS_TIMEOUT_MS ?? "");
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_REDIS_TIMEOUT_MS;
  }
  return Math.min(
    MAX_REDIS_TIMEOUT_MS,
    Math.max(MIN_REDIS_TIMEOUT_MS, Math.floor(parsed))
  );
}

export function applyTtlJitter(ttlSeconds: number): number {
  if (ttlSeconds < 10) {
    return ttlSeconds;
  }
  const factor = 0.9 + (randomInt(0, 10_000) / 10_000) * 0.2;
  return Math.max(1, Math.round(ttlSeconds * factor));
}

function getHitRatio(): number {
  const hits = cacheStats.l1Hits + cacheStats.l2Hits + cacheStats.swrHits;
  const total = hits + cacheStats.misses;
  if (total === 0) {
    return 0;
  }
  return Number((hits / total).toFixed(3));
}

function getRedisCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim() ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim() ||
    "";
  if (!url || !token) {
    return null;
  }
  return { url, token };
}

function getRedisClient(): Redis | null {
  if (!isCacheEnabled()) {
    return null;
  }
  const creds = getRedisCredentials();
  if (!creds) {
    return null;
  }
  const cacheSig = `${creds.url}|${creds.token}`;
  if (!cachedRedisClient || cachedRedisKey !== cacheSig) {
    cachedRedisClient = new Redis({
      url: creds.url,
      token: creds.token,
      retry: false,
      readYourWrites: false,
      enableAutoPipelining: false,
      signal: () =>
        typeof AbortSignal !== "undefined" &&
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(getRedisTimeoutMs())
          : new AbortController().signal,
    });
    cachedRedisKey = cacheSig;
  }
  return cachedRedisClient;
}

function getCircuitState(): CircuitState {
  if (circuitOpenUntilMs <= 0) {
    return "closed";
  }
  if (Date.now() < circuitOpenUntilMs) {
    return "open";
  }
  return "half-open";
}

function tryAcquireRedisGate(): { allowed: boolean; isProbe: boolean } {
  if (circuitOpenUntilMs <= 0) {
    return { allowed: true, isProbe: false };
  }
  if (Date.now() < circuitOpenUntilMs) {
    return { allowed: false, isProbe: false };
  }
  if (halfOpenProbeInFlight) {
    return { allowed: false, isProbe: false };
  }
  halfOpenProbeInFlight = true;
  return { allowed: true, isProbe: true };
}

function recordRedisSuccess(): void {
  consecutiveRedisFailures = 0;
  circuitOpenUntilMs = 0;
  halfOpenProbeInFlight = false;
  outageLoggedForWindow = false;
}

function recordRedisFailure(err: unknown, isProbe = false): void {
  halfOpenProbeInFlight = false;
  consecutiveRedisFailures += 1;
  if (isProbe || consecutiveRedisFailures >= FAILURE_THRESHOLD) {
    circuitOpenUntilMs = Date.now() + CIRCUIT_OPEN_MS;
    if (!outageLoggedForWindow) {
      outageLoggedForWindow = true;
      console.warn(
        "[cache] Redis circuit breaker opened for 30s (fail-open):",
        err instanceof Error ? err.message : String(err)
      );
    }
  }
}

async function withTimeout<T>(
  operation: Promise<T>,
  timeoutMs = getRedisTimeoutMs()
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Redis timeout after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

function removeMemoryKey(key: string): void {
  const existing = memoryStore.get(key);
  if (!existing) return;
  memoryStore.delete(key);
  for (const tag of existing.tags) {
    const keys = memoryTagIndex.get(tag);
    if (keys) {
      keys.delete(key);
      if (keys.size === 0) {
        memoryTagIndex.delete(tag);
      }
    }
  }
}

function memoryGet<T>(key: string): T | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    removeMemoryKey(key);
    return null;
  }
  // LRU touch: move to end of Map iteration order
  memoryStore.delete(key);
  memoryStore.set(key, entry);
  try {
    return JSON.parse(entry.valueJson) as T;
  } catch {
    removeMemoryKey(key);
    return null;
  }
}

function memorySetJson(
  key: string,
  valueJson: string,
  ttlSeconds: number,
  tags: string[]
): void {
  if (ttlSeconds <= 0) {
    removeMemoryKey(key);
    return;
  }

  removeMemoryKey(key);
  while (memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey === undefined) break;
    removeMemoryKey(oldestKey);
  }

  const normalizedTags = Array.from(new Set(tags.filter(Boolean)));
  memoryStore.set(key, {
    valueJson,
    expiresAt: Date.now() + ttlSeconds * 1000,
    tags: normalizedTags,
  });
  for (const tag of normalizedTags) {
    let set = memoryTagIndex.get(tag);
    if (!set) {
      set = new Set();
      memoryTagIndex.set(tag, set);
    }
    set.add(key);
  }
}

function memoryInvalidateTag(tag: string): void {
  const keys = memoryTagIndex.get(tag);
  if (!keys) return;
  for (const key of Array.from(keys)) {
    removeMemoryKey(key);
  }
  memoryTagIndex.delete(tag);
}

function memoryInvalidatePrefix(prefix: string): void {
  for (const key of Array.from(memoryStore.keys())) {
    if (key.startsWith(prefix)) {
      removeMemoryKey(key);
    }
  }
}

function clearMemoryAll(): void {
  memoryStore.clear();
  memoryTagIndex.clear();
  memoryRateBuckets.clear();
  inflightWraps.clear();
  cacheStats.l1Hits = 0;
  cacheStats.l2Hits = 0;
  cacheStats.misses = 0;
  cacheStats.swrHits = 0;
}

function isSwrEnvelope<T>(val: unknown): val is SwrEnvelope<T> {
  return (
    typeof val === "object" &&
    val !== null &&
    (val as Record<string, unknown>).__swr === true &&
    "data" in val &&
    typeof (val as Record<string, unknown>).softExpiresAt === "number"
  );
}

function parseRedisValue<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }
  return raw as T;
}

async function scanAndDeletePrefix(redis: Redis, prefix: string): Promise<void> {
  let cursor = "0";
  for (let i = 0; i < MAX_SCAN_ITERATIONS; i += 1) {
    const res = await withTimeout(
      redis.scan(cursor, { match: `${prefix}*`, count: 100 })
    );
    const nextCursor = String(res[0]);
    const keys = res[1];
    if (Array.isArray(keys) && keys.length > 0) {
      await withTimeout(redis.del(...keys));
    }
    if (nextCursor === "0") {
      break;
    }
    cursor = nextCursor;
  }
}

function scheduleBackgroundTask(task: () => Promise<unknown>): void {
  try {
    after(task);
  } catch {
    void task().catch(() => {});
  }
}

function computeRateLimitResult(
  bucketKey: string,
  count: number,
  limit: number,
  pttlMs: number,
  windowMs: number
): RateLimitBatchItemResult {
  const allowed = count <= limit;
  const remaining = Math.max(0, limit - count);
  if (allowed) {
    return {
      bucketKey,
      allowed: true,
      count,
      remaining,
      retryAfterSec: 0,
    };
  }
  const effectivePttl = pttlMs > 0 ? pttlMs : windowMs;
  return {
    bucketKey,
    allowed: false,
    count,
    remaining: 0,
    retryAfterSec: Math.max(1, Math.ceil(effectivePttl / 1000)),
  };
}

export function incrementMemoryRateLimitBatch(
  buckets: RateLimitBucketInput[]
): RateLimitBatchItemResult[] {
  const nowMs = Date.now();
  return buckets.map(({ bucketKey, limit, windowMs = 60_000 }) => {
    const existing = memoryRateBuckets.get(bucketKey);
    if (!existing || nowMs - existing.windowStartMs >= existing.windowMs) {
      if (!existing && memoryRateBuckets.size >= MAX_RATE_BUCKETS) {
        // Evict expired first, otherwise oldest entry
        for (const [k, entry] of memoryRateBuckets.entries()) {
          if (nowMs - entry.windowStartMs >= entry.windowMs) {
            memoryRateBuckets.delete(k);
          }
          if (memoryRateBuckets.size < MAX_RATE_BUCKETS) {
            break;
          }
        }
        while (memoryRateBuckets.size >= MAX_RATE_BUCKETS) {
          const oldestKey = memoryRateBuckets.keys().next().value;
          if (oldestKey === undefined) break;
          memoryRateBuckets.delete(oldestKey);
        }
      }
      memoryRateBuckets.delete(bucketKey);
      memoryRateBuckets.set(bucketKey, {
        count: 1,
        windowStartMs: nowMs,
        windowMs,
      });
      return computeRateLimitResult(bucketKey, 1, limit, 0, windowMs);
    }

    existing.count += 1;
    // Touch LRU order
    memoryRateBuckets.delete(bucketKey);
    memoryRateBuckets.set(bucketKey, existing);
    const pttlMs = Math.max(
      1,
      existing.windowStartMs + existing.windowMs - nowMs
    );
    return computeRateLimitResult(
      bucketKey,
      existing.count,
      limit,
      pttlMs,
      existing.windowMs
    );
  });
}

export async function getCacheHealth(): Promise<CacheHealthStatus> {
  const hitRatio = getHitRatio();

  if (!isCacheEnabled() || !getRedisCredentials()) {
    return {
      driver: "memory",
      ok: true,
      latencyMs: 0,
      hitRatio,
      circuit: "closed",
    };
  }

  const redis = getRedisClient();
  if (!redis) {
    return {
      driver: "memory",
      ok: true,
      latencyMs: 0,
      hitRatio,
      circuit: "closed",
    };
  }

  const circuit = getCircuitState();
  if (circuit === "open") {
    return {
      driver: "redis",
      ok: false,
      latencyMs: 0,
      hitRatio,
      circuit: "open",
    };
  }

  if (circuit === "half-open") {
    if (halfOpenProbeInFlight) {
      return {
        driver: "redis",
        ok: false,
        latencyMs: 0,
        hitRatio,
        circuit: "half-open",
      };
    }
    halfOpenProbeInFlight = true;
  }

  const startedAt = Date.now();
  try {
    await withTimeout(
      redis.ping(),
      Math.min(getRedisTimeoutMs(), DEFAULT_REDIS_TIMEOUT_MS)
    );
    recordRedisSuccess();
    return {
      driver: "redis",
      ok: true,
      latencyMs: Date.now() - startedAt,
      hitRatio,
      circuit: "closed",
    };
  } catch (err) {
    recordRedisFailure(err, circuit === "half-open");
    return {
      driver: "redis",
      ok: false,
      latencyMs: Date.now() - startedAt,
      hitRatio,
      circuit: getCircuitState(),
    };
  }
}

export async function incrementRateLimitBatch(
  buckets: RateLimitBucketInput[]
): Promise<RateLimitBatchItemResult[] | null> {
  if (buckets.length === 0) {
    return [];
  }

  const redis = getRedisClient();
  if (!redis) {
    return null;
  }

  const gate = tryAcquireRedisGate();
  if (!gate.allowed) {
    return null;
  }

  const items = buckets.map((b) => ({
    bucketKey: b.bucketKey,
    limit: b.limit,
    windowMs: b.windowMs ?? 60_000,
    redisKey: cacheKey("ratelimit", b.bucketKey),
  }));
  const keys = items.map((item) => item.redisKey);

  try {
    let results: RateLimitBatchItemResult[];

    if (typeof redis.eval === "function") {
      const args: number[] = [];
      for (const item of items) {
        args.push(item.windowMs, item.limit);
      }
      const raw = await withTimeout(
        redis.eval<number[], number[]>(RATE_LIMIT_BATCH_LUA, keys, args)
      );
      results = items.map((item, i) => {
        const count = Number(raw?.[i * 2] ?? 1);
        const pttl = Number(raw?.[i * 2 + 1] ?? 0);
        return computeRateLimitResult(
          item.bucketKey,
          count,
          item.limit,
          pttl,
          item.windowMs
        );
      });
    } else if (typeof redis.pipeline === "function") {
      const pipe = redis.pipeline();
      for (const item of items) {
        pipe.incr(item.redisKey);
        pipe.pttl(item.redisKey);
      }
      const raw = await withTimeout(pipe.exec<unknown[]>());
      const fixups: Array<{ key: string; windowMs: number }> = [];
      results = items.map((item, i) => {
        const count = Number(raw?.[i * 2] ?? 1);
        const pttl = Number(raw?.[i * 2 + 1] ?? -1);
        if (count === 1 || pttl < 0) {
          fixups.push({ key: item.redisKey, windowMs: item.windowMs });
        }
        return computeRateLimitResult(
          item.bucketKey,
          count,
          item.limit,
          pttl > 0 ? pttl : item.windowMs,
          item.windowMs
        );
      });
      if (fixups.length > 0) {
        const fixPipe = redis.pipeline();
        for (const f of fixups) {
          fixPipe.pexpire(f.key, f.windowMs);
        }
        await withTimeout(fixPipe.exec());
      }
    } else {
      // Fallback for simple mock Redis instances without eval/pipeline
      results = await withTimeout(
        Promise.all(
          items.map(async (item) => {
            const count = await redis.incr(item.redisKey);
            if (count === 1) {
              await redis.pexpire(item.redisKey, item.windowMs);
              return computeRateLimitResult(
                item.bucketKey,
                count,
                item.limit,
                0,
                item.windowMs
              );
            }
            if (count <= item.limit) {
              return computeRateLimitResult(
                item.bucketKey,
                count,
                item.limit,
                0,
                item.windowMs
              );
            }
            let pttl =
              typeof redis.pttl === "function"
                ? await redis.pttl(item.redisKey)
                : item.windowMs;
            if (typeof pttl !== "number" || pttl < 0) {
              await redis.pexpire(item.redisKey, item.windowMs);
              pttl = item.windowMs;
            }
            return computeRateLimitResult(
              item.bucketKey,
              count,
              item.limit,
              pttl,
              item.windowMs
            );
          })
        )
      );
    }

    recordRedisSuccess();
    return results;
  } catch (err) {
    recordRedisFailure(err, gate.isProbe);
    return null;
  }
}

export async function incrementRateLimitCounter(
  bucketKey: string,
  limit: number,
  windowMs = 60_000
): Promise<RateLimitCounterResult | null> {
  const batch = await incrementRateLimitBatch([
    { bucketKey, limit, windowMs },
  ]);
  const first = batch?.[0];
  if (!first) {
    return null;
  }
  const { allowed, count, remaining, retryAfterSec } = first;
  return { allowed, count, remaining, retryAfterSec };
}

interface InternalHit<T> {
  value: T;
  stale: boolean;
}

function getL1Hit<T>(key: string): InternalHit<T> | null {
  const raw = memoryGet<unknown>(key);
  if (raw === null) {
    return null;
  }
  if (isSwrEnvelope<T>(raw)) {
    const stale = Date.now() > raw.softExpiresAt;
    return { value: raw.data, stale };
  }
  return { value: raw as T, stale: false };
}

async function getInternal<T>(
  key: string,
  l1TtlSeconds?: number
): Promise<InternalHit<T> | null> {
  const startedAt = performance.now();

  if (!isCacheEnabled()) {
    recordServerTimingSpan("cache", performance.now() - startedAt, "bypass");
    return null;
  }

  const l1Hit = getL1Hit<T>(key);
  if (l1Hit !== null) {
    if (l1Hit.stale) {
      cacheStats.swrHits += 1;
      recordServerTimingSpan("cache", performance.now() - startedAt, "swr");
    } else {
      cacheStats.l1Hits += 1;
      recordServerTimingSpan("cache", performance.now() - startedAt, "l1");
    }
    return l1Hit;
  }

  const redis = getRedisClient();
  if (!redis) {
    cacheStats.misses += 1;
    recordServerTimingSpan("cache", performance.now() - startedAt, "miss");
    return null;
  }

  const gate = tryAcquireRedisGate();
  if (!gate.allowed) {
    cacheStats.misses += 1;
    recordServerTimingSpan("cache", performance.now() - startedAt, "bypass");
    return null;
  }

  try {
    const raw = await withTimeout(redis.get<unknown>(key));
    recordRedisSuccess();
    const parsed = parseRedisValue<unknown>(raw);
    if (parsed === null) {
      cacheStats.misses += 1;
      recordServerTimingSpan("cache", performance.now() - startedAt, "miss");
      return null;
    }

    const serialized = typeof raw === "string" ? raw : JSON.stringify(parsed);
    const l1Cap = Math.max(
      1,
      Math.floor(l1TtlSeconds ?? DEFAULT_L1_TTL_SECONDS)
    );
    memorySetJson(key, serialized, l1Cap, []);

    if (isSwrEnvelope<T>(parsed)) {
      const stale = Date.now() > parsed.softExpiresAt;
      if (stale) {
        cacheStats.swrHits += 1;
        recordServerTimingSpan("cache", performance.now() - startedAt, "swr");
      } else {
        cacheStats.l2Hits += 1;
        recordServerTimingSpan("cache", performance.now() - startedAt, "l2");
      }
      return { value: parsed.data, stale };
    }

    cacheStats.l2Hits += 1;
    recordServerTimingSpan("cache", performance.now() - startedAt, "l2");
    return { value: parsed as T, stale: false };
  } catch (err) {
    recordRedisFailure(err, gate.isProbe);
    cacheStats.misses += 1;
    recordServerTimingSpan("cache", performance.now() - startedAt, "bypass");
    return null;
  }
}

async function setInternal<T>(
  key: string,
  value: T,
  ttlSeconds = getDefaultTtlSeconds(),
  tags: string[] = [],
  l1TtlSeconds?: number
): Promise<void> {
  if (!isCacheEnabled()) {
    return;
  }

  if (value === undefined || value === null || ttlSeconds <= 0) {
    await cache.del(key);
    return;
  }

  let serializedJson: string;
  try {
    serializedJson = JSON.stringify(value);
  } catch {
    return;
  }
  if (!serializedJson) {
    return;
  }

  const normalizedTags = Array.from(new Set(tags.filter(Boolean)));
  const redis = getRedisClient();

  if (!redis) {
    memorySetJson(key, serializedJson, ttlSeconds, normalizedTags);
    return;
  }

  const l1Cap = Math.min(
    ttlSeconds,
    Math.max(1, l1TtlSeconds ?? DEFAULT_L1_TTL_SECONDS)
  );

  const gate = tryAcquireRedisGate();
  if (!gate.allowed) {
    // Circuit open: update L1 immediately and skip Redis (0ms overhead)
    memorySetJson(key, serializedJson, l1Cap, normalizedTags);
    return;
  }

  const ceilTtl = Math.max(1, Math.ceil(ttlSeconds));
  const tagTtl = Math.max(ceilTtl * 2, MIN_TAG_INDEX_TTL_SECONDS);

  try {
    if (typeof redis.pipeline === "function") {
      const pipe = redis.pipeline();
      pipe.set(key, serializedJson, { ex: ceilTtl });
      for (const tag of normalizedTags) {
        const tKey = tagKey(tag);
        pipe.sadd(tKey, key);
        pipe.expire(tKey, tagTtl);
      }
      await withTimeout(pipe.exec());
    } else {
      await withTimeout(
        (async () => {
          await redis.set(key, serializedJson, { ex: ceilTtl });
          for (const tag of normalizedTags) {
            const tKey = tagKey(tag);
            await redis.sadd(tKey, key);
            await redis.expire(tKey, tagTtl);
          }
        })()
      );
    }
    recordRedisSuccess();
    memorySetJson(key, serializedJson, l1Cap, normalizedTags);
  } catch (err) {
    recordRedisFailure(err, gate.isProbe);
  }
}

async function setWrappedValue<T>(
  key: string,
  fresh: T,
  ttlSeconds: number,
  options?: CacheWrapOptions
): Promise<void> {
  const jitteredTtl = applyTtlJitter(ttlSeconds);
  const swrSeconds = options?.swrSeconds ?? 0;
  if (swrSeconds > 0) {
    const envelope: SwrEnvelope<T> = {
      __swr: true,
      data: fresh,
      softExpiresAt: Date.now() + jitteredTtl * 1000,
    };
    await setInternal(
      key,
      envelope,
      jitteredTtl + swrSeconds,
      options?.tags ?? [],
      options?.l1TtlSeconds
    );
    return;
  }
  await setInternal(
    key,
    fresh,
    jitteredTtl,
    options?.tags ?? [],
    options?.l1TtlSeconds
  );
}

export const cache: CacheClient = {
  async get<T>(key: string): Promise<T | null> {
    const hit = await getInternal<T>(key);
    return hit ? hit.value : null;
  },

  async set<T>(
    key: string,
    value: T,
    ttlSeconds = getDefaultTtlSeconds(),
    tags: string[] = []
  ): Promise<void> {
    await setInternal(key, value, ttlSeconds, tags);
  },

  async del(key: string): Promise<void> {
    removeMemoryKey(key);
    if (!isCacheEnabled()) {
      return;
    }

    const redis = getRedisClient();
    if (!redis) {
      return;
    }
    const gate = tryAcquireRedisGate();
    if (!gate.allowed) {
      return;
    }

    try {
      await withTimeout(redis.del(key));
      recordRedisSuccess();
    } catch (err) {
      recordRedisFailure(err, gate.isProbe);
    }
  },

  async invalidateTag(tag: string): Promise<void> {
    memoryInvalidateTag(tag);
    if (!isCacheEnabled()) {
      return;
    }

    const redis = getRedisClient();
    if (!redis) {
      return;
    }
    const gate = tryAcquireRedisGate();
    if (!gate.allowed) {
      return;
    }

    const tKey = tagKey(tag);
    try {
      if (typeof redis.eval === "function") {
        await withTimeout(redis.eval(INVALIDATE_TAG_LUA, [tKey], []));
      } else {
        await withTimeout(
          (async () => {
            const members = await redis.smembers(tKey);
            const keysToDelete = Array.isArray(members)
              ? members.filter(
                  (k): k is string => typeof k === "string" && k.length > 0
                )
              : [];
            await redis.del(...keysToDelete, tKey);
          })()
        );
      }
      recordRedisSuccess();
    } catch (err) {
      recordRedisFailure(err, gate.isProbe);
    }
  },

  async invalidatePrefix(prefix: string): Promise<void> {
    memoryInvalidatePrefix(prefix);
    if (!isCacheEnabled()) {
      return;
    }

    const redis = getRedisClient();
    if (!redis) {
      return;
    }
    const gate = tryAcquireRedisGate();
    if (!gate.allowed) {
      return;
    }

    try {
      await scanAndDeletePrefix(redis, prefix);
      recordRedisSuccess();
    } catch (err) {
      recordRedisFailure(err, gate.isProbe);
    }
  },

  async wrap<T>(
    key: string,
    ttlSeconds: number,
    fn: () => Promise<T>,
    options?: CacheWrapOptions
  ): Promise<T> {
    if (!isCacheEnabled()) {
      const start = performance.now();
      try {
        return await fn();
      } finally {
        recordServerTimingSpan("cache", performance.now() - start, "bypass");
      }
    }

    // Fast synchronous L1 check before coalescing
    const l1Start = performance.now();
    const l1Hit = getL1Hit<T>(key);
    if (l1Hit !== null) {
      if (l1Hit.stale) {
        cacheStats.swrHits += 1;
        recordServerTimingSpan("cache", performance.now() - l1Start, "swr");
        if (!inflightWraps.has(key)) {
          const refreshPromise = (async () => {
            try {
              const fresh = await fn();
              if (fresh !== null && fresh !== undefined) {
                await setWrappedValue(key, fresh, ttlSeconds, options);
              }
              return fresh;
            } finally {
              inflightWraps.delete(key);
            }
          })();
          inflightWraps.set(key, refreshPromise);
          scheduleBackgroundTask(() => refreshPromise.catch(() => {}));
        }
      } else {
        cacheStats.l1Hits += 1;
        recordServerTimingSpan("cache", performance.now() - l1Start, "l1");
      }
      return l1Hit.value;
    }

    const existingInflight = inflightWraps.get(key) as Promise<T> | undefined;
    if (existingInflight) {
      const waitStart = performance.now();
      try {
        return await existingInflight;
      } finally {
        recordServerTimingSpan(
          "cache",
          performance.now() - waitStart,
          "coalesced"
        );
      }
    }

    const execBox: { promise?: Promise<T> } = {};
    const execPromise: Promise<T> = (async (): Promise<T> => {
      try {
        const hit = await getInternal<T>(key, options?.l1TtlSeconds);
        if (hit !== null) {
          if (hit.stale) {
            const refreshPromise = (async () => {
              try {
                const fresh = await fn();
                if (fresh !== null && fresh !== undefined) {
                  await setWrappedValue(key, fresh, ttlSeconds, options);
                }
                return fresh;
              } finally {
                inflightWraps.delete(key);
              }
            })();
            inflightWraps.set(key, refreshPromise);
            scheduleBackgroundTask(() => refreshPromise.catch(() => {}));
          }
          return hit.value;
        }

        const fresh = await fn();
        if (fresh !== null && fresh !== undefined) {
          await setWrappedValue(key, fresh, ttlSeconds, options);
        }
        return fresh;
      } finally {
        // Only delete if this execPromise is still the registered one
        if (execBox.promise && inflightWraps.get(key) === execBox.promise) {
          inflightWraps.delete(key);
        }
      }
    })();
    execBox.promise = execPromise;

    inflightWraps.set(key, execPromise);
    return execPromise;
  },

  async clearAll(): Promise<void> {
    clearMemoryAll();
    consecutiveRedisFailures = 0;
    circuitOpenUntilMs = 0;
    halfOpenProbeInFlight = false;
    outageLoggedForWindow = false;
    cachedRedisClient = null;
    cachedRedisKey = null;

    if (!isCacheEnabled()) {
      return;
    }

    const redis = getRedisClient();
    if (!redis) {
      return;
    }

    try {
      await scanAndDeletePrefix(redis, `${NAMESPACE_PREFIX}:`);
      recordRedisSuccess();
    } catch {
      // Ignore clearAll cleanup errors in tests/shutdown
    }
  },

  getCacheHealth,
};
