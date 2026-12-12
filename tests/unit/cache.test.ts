// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const redisMockState = vi.hoisted(() => ({
  kv: new Map<string, unknown>(),
  sets: new Map<string, Set<string>>(),
  ttls: new Map<string, number>(),
  pingImpl: null as null | (() => Promise<string>),
  getImpl: null as null | ((key: string) => Promise<unknown>),
  setImpl: null as null | ((key: string, val: unknown, opts?: unknown) => Promise<unknown>),
  delImpl: null as null | ((...keys: string[]) => Promise<number>),
  incrImpl: null as null | ((key: string) => Promise<number>),
  pexpireImpl: null as null | ((key: string, ms: number) => Promise<number>),
  pttlImpl: null as null | ((key: string) => Promise<number>),
  callCounts: { ping: 0, get: 0, set: 0, incr: 0 },
  reset() {
    this.kv.clear();
    this.sets.clear();
    this.ttls.clear();
    this.pingImpl = null;
    this.getImpl = null;
    this.setImpl = null;
    this.delImpl = null;
    this.incrImpl = null;
    this.pexpireImpl = null;
    this.pttlImpl = null;
    this.callCounts = { ping: 0, get: 0, set: 0, incr: 0 };
  },
}));

vi.mock("@upstash/redis", () => {
  class MockRedis {
    async ping() {
      redisMockState.callCounts.ping += 1;
      if (redisMockState.pingImpl) return redisMockState.pingImpl();
      return "PONG";
    }
    async get(key: string) {
      redisMockState.callCounts.get += 1;
      if (redisMockState.getImpl) return redisMockState.getImpl(key);
      return redisMockState.kv.has(key) ? redisMockState.kv.get(key) : null;
    }
    async set(key: string, value: unknown, opts?: unknown) {
      redisMockState.callCounts.set += 1;
      if (redisMockState.setImpl) return redisMockState.setImpl(key, value, opts);
      redisMockState.kv.set(key, value);
      return "OK";
    }
    async del(...keys: string[]) {
      if (redisMockState.delImpl) return redisMockState.delImpl(...keys);
      let count = 0;
      for (const k of keys) {
        if (redisMockState.kv.delete(k)) count += 1;
        if (redisMockState.sets.delete(k)) count += 1;
      }
      return count;
    }
    async sadd(key: string, ...members: string[]) {
      let set = redisMockState.sets.get(key);
      if (!set) {
        set = new Set();
        redisMockState.sets.set(key, set);
      }
      let added = 0;
      for (const m of members) {
        if (!set.has(m)) {
          set.add(m);
          added += 1;
        }
      }
      return added;
    }
    async smembers(key: string) {
      return Array.from(redisMockState.sets.get(key) ?? []);
    }
    async expire(_key: string, _sec: number) {
      return 1;
    }
    async scan(cursor: string | number, opts?: { match?: string }) {
      const pattern = opts?.match ?? "*";
      const prefix = pattern.endsWith("*") ? pattern.slice(0, -1) : pattern;
      const keys = Array.from(redisMockState.kv.keys()).filter((k) =>
        k.startsWith(prefix)
      );
      return ["0", keys] as [string, string[]];
    }
    async incr(key: string) {
      redisMockState.callCounts.incr += 1;
      if (redisMockState.incrImpl) return redisMockState.incrImpl(key);
      const next = (Number(redisMockState.kv.get(key) ?? 0) || 0) + 1;
      redisMockState.kv.set(key, next);
      return next;
    }
    async pexpire(key: string, ms: number) {
      if (redisMockState.pexpireImpl) return redisMockState.pexpireImpl(key, ms);
      redisMockState.ttls.set(key, ms);
      return 1;
    }
    async pttl(key: string) {
      if (redisMockState.pttlImpl) return redisMockState.pttlImpl(key);
      return redisMockState.ttls.get(key) ?? -1;
    }
  }
  return { Redis: MockRedis };
});

vi.mock("firebase-admin/app", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminAppMock();
});

vi.mock("firebase-admin/auth", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminAuthMock();
});

vi.mock("firebase-admin/firestore", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminFirestoreMock();
});

import {
  cache,
  cacheKey,
  getCacheHealth,
  incrementRateLimitCounter,
} from "@/lib/cache";
import {
  consumeRateLimitBucket,
  getCaseWithDetails,
  listCasesForUser,
  listOfficerQueue,
  recordOfficerDecision,
  withdrawConsentTransaction,
} from "@/lib/db/store";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getSchemes } from "@/app/api/schemes/route";
import { GET as getCases } from "@/app/api/cases/route";
import {
  getSeededBearerToken,
  resetTestStore,
  setupFirebaseTestEnv,
} from "./helpers/firebaseTestMock";

describe("Cache layer (LRU + Upstash Redis + Circuit Breaker)", () => {
  const origEnv = { ...process.env };

  beforeEach(async () => {
    setupFirebaseTestEnv();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.CACHE_ENABLED;
    redisMockState.reset();
    await cache.clearAll();
    await resetTestStore();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    process.env = { ...origEnv };
  });

  it("handles hit/miss, JSON-safe isolation, and TTL expiration on memory LRU", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T10:00:00.000Z"));

    const key = cacheKey("user", "u1:profile");
    expect(key).toBe("creditsetu:v1:user:u1:profile");
    expect(await cache.get(key)).toBeNull();

    const original = { id: "u1", nested: { score: 72 } };
    await cache.set(key, original, 10, ["user:u1"]);
    original.nested.score = 999;

    const hit = await cache.get<{ id: string; nested: { score: number } }>(key);
    expect(hit).toEqual({ id: "u1", nested: { score: 72 } });

    vi.advanceTimersByTime(10_500);
    expect(await cache.get(key)).toBeNull();

    const health = await getCacheHealth();
    expect(health.driver).toBe("memory");
    expect(health.ok).toBe(true);
  });

  it("enforces bounded LRU eviction (max 500) and supports tag + prefix invalidation", async () => {
    for (let i = 0; i < 505; i += 1) {
      await cache.set(
        cacheKey("bulk", String(i)),
        { i },
        60,
        i % 2 === 0 ? ["even"] : ["odd"]
      );
    }
    // Oldest entries (0..4) were evicted; newest survive
    expect(await cache.get(cacheKey("bulk", "0"))).toBeNull();
    expect(await cache.get(cacheKey("bulk", "504"))).toEqual({ i: 504 });

    await cache.invalidateTag("even");
    expect(await cache.get(cacheKey("bulk", "504"))).toBeNull();
    expect(await cache.get(cacheKey("bulk", "503"))).toEqual({ i: 503 });

    await cache.invalidatePrefix("creditsetu:v1:bulk:50");
    expect(await cache.get(cacheKey("bulk", "503"))).toBeNull();
  });

  it("prevents cross-user key collisions and isolates per-user keys", async () => {
    const keyA = cacheKey("user", "uid-alpha:cases");
    const keyB = cacheKey("user", "uid-beta:cases");
    expect(keyA).not.toBe(keyB);

    await cache.set(keyA, [{ id: "case-alpha", userId: "uid-alpha" }], 30, [
      "user:uid-alpha",
    ]);
    await cache.set(keyB, [{ id: "case-beta", userId: "uid-beta" }], 30, [
      "user:uid-beta",
    ]);

    expect(await cache.get(keyA)).toEqual([
      { id: "case-alpha", userId: "uid-alpha" },
    ]);
    expect(await cache.get(keyB)).toEqual([
      { id: "case-beta", userId: "uid-beta" },
    ]);

    await cache.invalidateTag("user:uid-alpha");
    expect(await cache.get(keyA)).toBeNull();
    expect(await cache.get(keyB)).toEqual([
      { id: "case-beta", userId: "uid-beta" },
    ]);
  });

  it("opens Redis circuit breaker after 3 consecutive errors/timeouts, logs once, and recovers after 30s", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T10:00:00.000Z"));

    process.env.UPSTASH_REDIS_REST_URL = "https://mock-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    redisMockState.getImpl = async () => {
      throw new Error("ECONNREFUSED");
    };
    redisMockState.setImpl = async () => {
      throw new Error("ECONNREFUSED");
    };

    const loader = vi.fn(async () => ({ fresh: true }));

    // 3 consecutive failures open the circuit (call 1: get+set=2 errors, call 2: get hits 3rd error -> opens, set skipped!)
    for (let i = 0; i < 3; i += 1) {
      const val = await cache.wrap("creditsetu:v1:test:cb", 30, loader);
      expect(val).toEqual({ fresh: true });
    }
    expect(redisMockState.callCounts.get).toBeLessThanOrEqual(3);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    const callsBeforeOpenChecks = redisMockState.callCounts.get;

    // While circuit is open (30s), Redis is NOT called and wrap falls through seamlessly
    const duringOutage = await cache.wrap("creditsetu:v1:test:cb", 30, loader);
    expect(duringOutage).toEqual({ fresh: true });
    expect(redisMockState.callCounts.get).toBe(callsBeforeOpenChecks);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    const degradedHealth = await getCacheHealth();
    expect(degradedHealth).toMatchObject({
      driver: "redis",
      ok: false,
      latencyMs: 0,
      circuit: "open",
    });
    expect(typeof degradedHealth.hitRatio).toBe("number");

    // Timeout (>120ms) also counts as a Redis error
    vi.advanceTimersByTime(31_000);
    redisMockState.getImpl = () => new Promise(() => {}); // hangs forever
    redisMockState.setImpl = () => new Promise(() => {});
    const timeoutPromise = cache.get("creditsetu:v1:test:timeout");
    await vi.advanceTimersByTimeAsync(150);
    expect(await timeoutPromise).toBeNull();

    // Recover Redis and confirm health returns ok: true
    vi.advanceTimersByTime(31_000);
    redisMockState.getImpl = null;
    redisMockState.setImpl = null;
    const recovered = await getCacheHealth();
    expect(recovered.driver).toBe("redis");
    expect(recovered.ok).toBe(true);
  });

  it("rate limits using Redis atomic INCR+PEXPIRE and fails open to Firestore when Redis errors", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://mock-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

    const r1 = await incrementRateLimitCounter("ip:203.0.113.10", 2, 60_000);
    const r2 = await incrementRateLimitCounter("ip:203.0.113.10", 2, 60_000);
    const r3 = await incrementRateLimitCounter("ip:203.0.113.10", 2, 60_000);

    expect(r1).toEqual({ allowed: true, count: 1, remaining: 1, retryAfterSec: 0 });
    expect(r2).toEqual({ allowed: true, count: 2, remaining: 0, retryAfterSec: 0 });
    expect(r3?.allowed).toBe(false);
    expect(r3?.count).toBe(3);
    expect(r3?.retryAfterSec).toBe(60);

    // When Redis throws, incrementRateLimitCounter returns null and consumeRateLimitBucket falls back to Firestore
    redisMockState.incrImpl = async () => {
      throw new Error("Redis unavailable");
    };
    expect(await incrementRateLimitCounter("ip:203.0.113.11", 2, 60_000)).toBeNull();

    const fs1 = await consumeRateLimitBucket("ip:203.0.113.11", 2, 60_000);
    const fs2 = await consumeRateLimitBucket("ip:203.0.113.11", 2, 60_000);
    const fs3 = await consumeRateLimitBucket("ip:203.0.113.11", 2, 60_000);
    expect(fs1.allowed).toBe(true);
    expect(fs2.allowed).toBe(true);
    expect(fs3.allowed).toBe(false);
  });

  it("invalidates cached user cases, officer queue, and case details on consent withdrawal & officer decision", async () => {
    const SEEDED_PENDING_CASE_ID = "33333333-3333-4333-8333-333333333302";

    // Warm caches
    const user1CasesBefore = await listCasesForUser("user-test-1");
    const targetCase = user1CasesBefore.find(
      (c) => c.consentId && c.status !== "WITHDRAWN"
    );
    expect(targetCase).toBeDefined();
    const targetCaseId = targetCase!.id;
    const targetConsentId = targetCase!.consentId!;

    const queueBefore = await listOfficerQueue({ filter: "all", sort: "priority" });
    const detailsBefore = await getCaseWithDetails(targetCaseId);
    expect(user1CasesBefore.length).toBeGreaterThan(0);
    expect(queueBefore.cases.length).toBeGreaterThan(0);
    expect(detailsBefore?.summary.status).not.toBe("WITHDRAWN");

    // Mutate via withdrawConsentTransaction -> cached reads must reflect WITHDRAWN immediately
    const withdrawRes = await withdrawConsentTransaction({
      consentId: targetConsentId,
      userId: "user-test-1",
      caseId: targetCaseId,
      reason: "Cache invalidation verification",
    });
    expect(withdrawRes.ok).toBe(true);

    const detailsAfterWithdraw = await getCaseWithDetails(targetCaseId);
    const user1CasesAfterWithdraw = await listCasesForUser("user-test-1");
    const queueAfterWithdraw = await listOfficerQueue({ filter: "all", sort: "priority" });
    expect(detailsAfterWithdraw?.summary.status).toBe("WITHDRAWN");
    expect(
      user1CasesAfterWithdraw.find((c) => c.id === targetCaseId)?.status
    ).toBe("WITHDRAWN");
    expect(
      queueAfterWithdraw.cases.find((c) => c.id === targetCaseId)?.status
    ).toBe("WITHDRAWN");

    // Warm case-2 details and officer queue, then decide via recordOfficerDecision
    const pendingDetailsBefore = await getCaseWithDetails(SEEDED_PENDING_CASE_ID);
    expect(pendingDetailsBefore?.summary.status).toBe("NEEDS_OFFICER");
    const user2CasesBefore = await listCasesForUser("user-test-2");
    expect(
      user2CasesBefore.find((c) => c.id === SEEDED_PENDING_CASE_ID)?.status
    ).toBe("NEEDS_OFFICER");

    const decisionRes = await recordOfficerDecision({
      caseId: SEEDED_PENDING_CASE_ID,
      officerId: "officer-test-1",
      decision: "APPROVED",
      reason: "Verified steady synthetic UPI receipts and timely bills.",
    });
    expect(decisionRes.ok).toBe(true);

    const pendingDetailsAfter = await getCaseWithDetails(SEEDED_PENDING_CASE_ID);
    const user2CasesAfter = await listCasesForUser("user-test-2");
    const queueAfterDecision = await listOfficerQueue({ filter: "all", sort: "priority" });
    expect(pendingDetailsAfter?.summary.status).toBe("APPROVED");
    expect(
      user2CasesAfter.find((c) => c.id === SEEDED_PENDING_CASE_ID)?.status
    ).toBe("APPROVED");
    expect(
      queueAfterDecision.cases.find((c) => c.id === SEEDED_PENDING_CASE_ID)?.status
    ).toBe("APPROVED");
  });

  it("exposes cache health and safe public vs private Cache-Control headers on API routes", async () => {
    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get("cache-control")).toBe("private, no-store");
    const healthJson = (await healthRes.json()) as {
      cache?: { driver: string; ok: boolean; latencyMs: number };
    };
    expect(healthJson.cache?.driver).toBe("memory");
    expect(healthJson.cache?.ok).toBe(true);

    const schemesRes = await getSchemes();
    expect(schemesRes.status).toBe(200);
    expect(schemesRes.headers.get("cache-control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=600"
    );
    const schemesJson = (await schemesRes.json()) as {
      schemes: unknown[];
      personas: unknown[];
      synthetic: boolean;
    };
    expect(schemesJson.synthetic).toBe(true);
    expect(schemesJson.schemes.length).toBeGreaterThanOrEqual(4);

    const casesRes = await getCases(
      new Request("http://localhost/api/cases", {
        headers: {
          authorization: `Bearer ${getSeededBearerToken("user-test-1")}`,
        },
      })
    );
    expect(casesRes.status).toBe(200);
    expect(casesRes.headers.get("cache-control")).toBe("private, no-store");
    expect(casesRes.headers.get("vary")).toContain("Authorization");
  });
});
