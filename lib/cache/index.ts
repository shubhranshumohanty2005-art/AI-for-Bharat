import { Redis } from "@upstash/redis";

const NAMESPACE_PREFIX = "creditsetu:v1";
const MAX_MEMORY_ENTRIES = 500;
const REDIS_TIMEOUT_MS = 250;
const FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 30_000;
const DEFAULT_TTL_SECONDS = 30;
const TAG_INDEX_TTL_SECONDS = 3600;
const MAX_SCAN_ITERATIONS = 20;

export type CacheDriver = "redis" | "memory";

export interface CacheHealthStatus {
  driver: CacheDriver;
  ok: boolean;
  latencyMs: number;
}

export interface CacheWrapOptions {
  tags?: string[];
}

export interface RateLimitCounterResult {
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterSec: number;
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

const memoryStore = new Map<string, MemoryEntry>();
const memoryTagIndex = new Map<string, Set<string>>();

let cachedRedisKey: string | null = null;
let cachedRedisClient: Redis | null = null;
let consecutiveRedisFailures = 0;
let circuitOpenUntilMs = 0;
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
      signal: () =>
        typeof AbortSignal !== "undefined" &&
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(REDIS_TIMEOUT_MS)
          : new AbortController().signal,
    });
    cachedRedisKey = cacheSig;
  }
  return cachedRedisClient;
}

function isCircuitOpen(): boolean {
  if (circuitOpenUntilMs <= 0) {
    return false;
  }
  if (Date.now() < circuitOpenUntilMs) {
    return true;
  }
  // Half-open: allow one probe after cooldown window
  circuitOpenUntilMs = 0;
  return false;
}

function recordRedisSuccess(): void {
  consecutiveRedisFailures = 0;
  circuitOpenUntilMs = 0;
  outageLoggedForWindow = false;
}

function recordRedisFailure(err: unknown): void {
  consecutiveRedisFailures += 1;
  if (consecutiveRedisFailures >= FAILURE_THRESHOLD) {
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
  timeoutMs = REDIS_TIMEOUT_MS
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

function memorySet<T>(
  key: string,
  value: T,
  ttlSeconds: number,
  tags: string[]
): void {
  if (value === undefined || value === null) {
    removeMemoryKey(key);
    return;
  }
  if (ttlSeconds <= 0) {
    removeMemoryKey(key);
    return;
  }
  let valueJson: string;
  try {
    valueJson = JSON.stringify(value);
  } catch {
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
}

function normalizeJsonSafe<T>(value: T): T | null {
  if (value === undefined || value === null) {
    return null;
  }
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return null;
  }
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

export async function getCacheHealth(): Promise<CacheHealthStatus> {
  if (!isCacheEnabled() || !getRedisCredentials()) {
    return { driver: "memory", ok: true, latencyMs: 0 };
  }

  const redis = getRedisClient();
  if (!redis) {
    return { driver: "memory", ok: true, latencyMs: 0 };
  }

  if (isCircuitOpen()) {
    return { driver: "redis", ok: false, latencyMs: 0 };
  }

  const startedAt = Date.now();
  try {
    await withTimeout(redis.ping());
    recordRedisSuccess();
    return {
      driver: "redis",
      ok: true,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    recordRedisFailure(err);
    return {
      driver: "redis",
      ok: false,
      latencyMs: Date.now() - startedAt,
    };
  }
}

export async function incrementRateLimitCounter(
  bucketKey: string,
  limit: number,
  windowMs = 60_000
): Promise<RateLimitCounterResult | null> {
  const redis = getRedisClient();
  if (!redis || isCircuitOpen()) {
    return null;
  }

  const key = cacheKey("ratelimit", bucketKey);
  try {
    const result = await withTimeout(
      (async (): Promise<RateLimitCounterResult> => {
        const count = await redis.incr(key);
        if (count === 1) {
          await redis.pexpire(key, windowMs);
        }
        const allowed = count <= limit;
        const remaining = Math.max(0, limit - count);
        if (allowed) {
          return {
            allowed: true,
            count,
            remaining,
            retryAfterSec: 0,
          };
        }

        let pttl =
          typeof redis.pttl === "function" ? await redis.pttl(key) : windowMs;
        if (typeof pttl !== "number" || pttl < 0) {
          await redis.pexpire(key, windowMs);
          pttl = windowMs;
        }
        return {
          allowed: false,
          count,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil(pttl / 1000)),
        };
      })()
    );
    recordRedisSuccess();
    return result;
  } catch (err) {
    recordRedisFailure(err);
    return null;
  }
}

export const cache: CacheClient = {
  async get<T>(key: string): Promise<T | null> {
    if (!isCacheEnabled()) {
      return null;
    }

    const redis = getRedisClient();
    if (!redis) {
      return memoryGet<T>(key);
    }

    if (isCircuitOpen()) {
      return null;
    }

    try {
      const raw = await withTimeout(redis.get<T>(key));
      recordRedisSuccess();
      return parseRedisValue<T>(raw);
    } catch (err) {
      recordRedisFailure(err);
      return null;
    }
  },

  async set<T>(
    key: string,
    value: T,
    ttlSeconds = getDefaultTtlSeconds(),
    tags: string[] = []
  ): Promise<void> {
    if (!isCacheEnabled()) {
      return;
    }

    const safeValue = normalizeJsonSafe(value);
    if (safeValue === null || ttlSeconds <= 0) {
      await cache.del(key);
      return;
    }

    const redis = getRedisClient();
    if (!redis) {
      memorySet(key, safeValue, ttlSeconds, tags);
      return;
    }

    if (isCircuitOpen()) {
      return;
    }

    const normalizedTags = Array.from(new Set(tags.filter(Boolean)));
    try {
      await withTimeout(
        (async () => {
          await redis.set(key, safeValue, { ex: Math.ceil(ttlSeconds) });
          for (const tag of normalizedTags) {
            const tKey = tagKey(tag);
            await redis.sadd(tKey, key);
            await redis.expire(
              tKey,
              Math.max(Math.ceil(ttlSeconds), TAG_INDEX_TTL_SECONDS)
            );
          }
        })()
      );
      recordRedisSuccess();
    } catch (err) {
      recordRedisFailure(err);
    }
  },

  async del(key: string): Promise<void> {
    removeMemoryKey(key);
    if (!isCacheEnabled()) {
      return;
    }

    const redis = getRedisClient();
    if (!redis || isCircuitOpen()) {
      return;
    }

    try {
      await withTimeout(redis.del(key));
      recordRedisSuccess();
    } catch (err) {
      recordRedisFailure(err);
    }
  },

  async invalidateTag(tag: string): Promise<void> {
    memoryInvalidateTag(tag);
    if (!isCacheEnabled()) {
      return;
    }

    const redis = getRedisClient();
    if (!redis || isCircuitOpen()) {
      return;
    }

    const tKey = tagKey(tag);
    try {
      await withTimeout(
        (async () => {
          const members = await redis.smembers(tKey);
          const keysToDelete = Array.isArray(members)
            ? members.filter((k): k is string => typeof k === "string" && k.length > 0)
            : [];
          await redis.del(...keysToDelete, tKey);
        })()
      );
      recordRedisSuccess();
    } catch (err) {
      recordRedisFailure(err);
    }
  },

  async invalidatePrefix(prefix: string): Promise<void> {
    memoryInvalidatePrefix(prefix);
    if (!isCacheEnabled()) {
      return;
    }

    const redis = getRedisClient();
    if (!redis || isCircuitOpen()) {
      return;
    }

    try {
      await scanAndDeletePrefix(redis, prefix);
      recordRedisSuccess();
    } catch (err) {
      recordRedisFailure(err);
    }
  },

  async wrap<T>(
    key: string,
    ttlSeconds: number,
    fn: () => Promise<T>,
    options?: CacheWrapOptions
  ): Promise<T> {
    const cached = await cache.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const fresh = await fn();
    if (fresh !== null && fresh !== undefined) {
      await cache.set(key, fresh, ttlSeconds, options?.tags);
    }
    return fresh;
  },

  async clearAll(): Promise<void> {
    clearMemoryAll();
    consecutiveRedisFailures = 0;
    circuitOpenUntilMs = 0;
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
