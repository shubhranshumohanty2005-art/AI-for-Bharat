// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const perfMockState = vi.hoisted(() => ({
  kv: new Map<string, unknown>(),
  sets: new Map<string, Set<string>>(),
  ttls: new Map<string, number>(),
  pingDelayMs: 0,
  pingError: null as Error | null,
  getDelayMs: 0,
  getError: null as Error | null,
  setDelayMs: 0,
  setError: null as Error | null,
  callCounts: {
    ping: 0,
    get: 0,
    set: 0,
    pipelineExec: 0,
    eval: 0,
    verifyIdToken: 0,
  },
  reset() {
    this.kv.clear();
    this.sets.clear();
    this.ttls.clear();
    this.pingDelayMs = 0;
    this.pingError = null;
    this.getDelayMs = 0;
    this.getError = null;
    this.setDelayMs = 0;
    this.setError = null;
    this.callCounts = {
      ping: 0,
      get: 0,
      set: 0,
      pipelineExec: 0,
      eval: 0,
      verifyIdToken: 0,
    };
  },
}));

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

vi.mock("@upstash/redis", () => {
  class MockRedis {
    async ping() {
      perfMockState.callCounts.ping += 1;
      if (perfMockState.pingDelayMs > 0) {
        await delay(perfMockState.pingDelayMs);
      }
      if (perfMockState.pingError) throw perfMockState.pingError;
      return "PONG";
    }
    async get(key: string) {
      perfMockState.callCounts.get += 1;
      if (perfMockState.getDelayMs > 0) {
        await delay(perfMockState.getDelayMs);
      }
      if (perfMockState.getError) throw perfMockState.getError;
      return perfMockState.kv.has(key) ? perfMockState.kv.get(key) : null;
    }
    async set(key: string, value: unknown) {
      perfMockState.callCounts.set += 1;
      if (perfMockState.setDelayMs > 0) {
        await delay(perfMockState.setDelayMs);
      }
      if (perfMockState.setError) throw perfMockState.setError;
      perfMockState.kv.set(key, value);
      return "OK";
    }
    async del(...keys: string[]) {
      let count = 0;
      for (const k of keys) {
        if (perfMockState.kv.delete(k)) count += 1;
        if (perfMockState.sets.delete(k)) count += 1;
      }
      return count;
    }
    async scan(_cursor: string | number, opts?: { match?: string }) {
      const pattern = opts?.match ?? "*";
      const prefix = pattern.endsWith("*") ? pattern.slice(0, -1) : pattern;
      const keys = Array.from(perfMockState.kv.keys()).filter((k) =>
        k.startsWith(prefix)
      );
      return ["0", keys] as [string, string[]];
    }
    pipeline() {
      const ops: Array<() => unknown> = [];
      const pipe = {
        set: (key: string, val: unknown) => {
          ops.push(() => {
            perfMockState.kv.set(key, val);
            return "OK";
          });
          return pipe;
        },
        sadd: (key: string, ...members: string[]) => {
          ops.push(() => {
            let set = perfMockState.sets.get(key);
            if (!set) {
              set = new Set();
              perfMockState.sets.set(key, set);
            }
            for (const m of members) set.add(m);
            return members.length;
          });
          return pipe;
        },
        expire: (_key: string, _sec: number) => {
          ops.push(() => 1);
          return pipe;
        },
        incr: (key: string) => {
          ops.push(() => {
            const next = (Number(perfMockState.kv.get(key) ?? 0) || 0) + 1;
            perfMockState.kv.set(key, next);
            return next;
          });
          return pipe;
        },
        pttl: (key: string) => {
          ops.push(() => perfMockState.ttls.get(key) ?? -1);
          return pipe;
        },
        pexpire: (key: string, ms: number) => {
          ops.push(() => {
            perfMockState.ttls.set(key, ms);
            return 1;
          });
          return pipe;
        },
        exec: async () => {
          perfMockState.callCounts.pipelineExec += 1;
          if (perfMockState.setDelayMs > 0) {
            await delay(perfMockState.setDelayMs);
          }
          if (perfMockState.setError) throw perfMockState.setError;
          return ops.map((op) => op());
        },
      };
      return pipe;
    }
    async eval(script: string, keys: string[], args: number[]) {
      perfMockState.callCounts.eval += 1;
      if (script.includes("SMEMBERS")) {
        const tKey = keys[0]!;
        const members = Array.from(perfMockState.sets.get(tKey) ?? []);
        for (const m of members) perfMockState.kv.delete(m);
        perfMockState.sets.delete(tKey);
        return members.length;
      }
      // Rate limit batch Lua
      const out: number[] = [];
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i]!;
        const windowMs = Number(args[i * 2] ?? 60_000);
        const limit = Number(args[i * 2 + 1] ?? 30);
        const count = (Number(perfMockState.kv.get(key) ?? 0) || 0) + 1;
        perfMockState.kv.set(key, count);
        if (count === 1) {
          perfMockState.ttls.set(key, windowMs);
          out.push(count, windowMs);
        } else if (count > limit) {
          out.push(count, perfMockState.ttls.get(key) ?? windowMs);
        } else {
          out.push(count, 0);
        }
      }
      return out;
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
  const authMock = mod.createFirebaseAdminAuthMock();
  return {
    ...authMock,
    getAuth: (...args: unknown[]) => {
      const auth = (authMock.getAuth as (...a: unknown[]) => { verifyIdToken: (t: string) => Promise<unknown> })(...args);
      const origVerify = auth.verifyIdToken.bind(auth);
      return {
        ...auth,
        verifyIdToken: async (token: string) => {
          perfMockState.callCounts.verifyIdToken += 1;
          return origVerify(token);
        },
      };
    },
  };
});

vi.mock("firebase-admin/firestore", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminFirestoreMock();
});

import {
  applyTtlJitter,
  cache,
  cacheKey,
  getCacheHealth,
  incrementRateLimitBatch,
} from "@/lib/cache";
import { requireAuth } from "@/lib/auth/session";
import { runProfileBuildEngine } from "@/lib/api/engines";
import { resetMemoryStore } from "@/lib/db/store";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getSchemes } from "@/app/api/schemes/route";
import { GET as getPersonaStats } from "@/app/api/persona-stats/route";
import { GET as getCases } from "@/app/api/cases/route";
import { GET as getProfile } from "@/app/api/auth/profile/route";
import { GET as getOfficerQueue } from "@/app/api/officer/queue/route";
import { GET as getAdminOverview } from "@/app/api/admin/overview/route";
import { GET as getAdminAudit } from "@/app/api/admin/audit/route";
import {
  createTestIdToken,
  getSeededBearerToken,
  resetTestStore,
  setupFirebaseTestEnv,
} from "./helpers/firebaseTestMock";

const origEnv = { ...process.env };

describe("Performance & Caching Regression Guards", () => {
  beforeEach(async () => {
    perfMockState.reset();
    setupFirebaseTestEnv();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.CACHE_ENABLED;
    delete process.env.REDIS_TIMEOUT_MS;
    await resetTestStore();
    await resetMemoryStore();
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env = { ...origEnv };
  });

  it("enforces L1 -> L2 hit order, request coalescing, and non-blocking SWR background refresh", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-12T10:00:00.000Z"));
    process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

    let loaderCount = 0;
    const loader = async () => {
      loaderCount += 1;
      return { version: loaderCount };
    };

    // Concurrent miss: coalesced into 1 loader call and 1 pipelined Redis write
    const initial = await Promise.all([
      cache.wrap("creditsetu:v1:perf:swr", 10, loader, {
        swrSeconds: 30,
        l1TtlSeconds: 3,
        tags: ["perf-tag"],
      }),
      cache.wrap("creditsetu:v1:perf:swr", 10, loader, {
        swrSeconds: 30,
        l1TtlSeconds: 3,
        tags: ["perf-tag"],
      }),
    ]);
    expect(initial).toEqual([{ version: 1 }, { version: 1 }]);
    expect(loaderCount).toBe(1);
    expect(perfMockState.callCounts.pipelineExec).toBe(1);

    // L1 hit: does NOT call Redis get
    const getsBeforeL1 = perfMockState.callCounts.get;
    const l1Val = await cache.wrap("creditsetu:v1:perf:swr", 10, loader, {
      swrSeconds: 30,
      l1TtlSeconds: 3,
    });
    expect(l1Val).toEqual({ version: 1 });
    expect(perfMockState.callCounts.get).toBe(getsBeforeL1);

    // Advance past L1 TTL (3s) but inside soft TTL (10s) -> L2 Redis hit
    vi.advanceTimersByTime(4_000);
    const l2Val = await cache.wrap("creditsetu:v1:perf:swr", 10, loader, {
      swrSeconds: 30,
      l1TtlSeconds: 3,
    });
    expect(l2Val).toEqual({ version: 1 });
    expect(perfMockState.callCounts.get).toBe(getsBeforeL1 + 1);

    // Advance past soft TTL (10s + jitter up to 11s) -> stale hit returns old value immediately without blocking on slow loader
    vi.advanceTimersByTime(12_000);
    let resolveSlowRefresh!: (val: { version: number }) => void;
    const slowRefresh = new Promise<{ version: number }>((resolve) => {
      resolveSlowRefresh = resolve;
    });
    const staleVal = await cache.wrap(
      "creditsetu:v1:perf:swr",
      10,
      () => slowRefresh,
      { swrSeconds: 30, l1TtlSeconds: 3 }
    );
    expect(staleVal).toEqual({ version: 1 });

    // Complete background refresh and confirm next read sees updated value
    resolveSlowRefresh({ version: 2 });
    await Promise.resolve();
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(10);
    const updated = await cache.wrap("creditsetu:v1:perf:swr", 10, loader, {
      swrSeconds: 30,
      l1TtlSeconds: 3,
    });
    expect(updated).toEqual({ version: 2 });
  });

  it("applies TTL jitter only >=10s, isolates per-user keys, invalidates tags via Lua EVAL, and batches rate limits", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

    expect(applyTtlJitter(5)).toBe(5);
    for (let i = 0; i < 30; i += 1) {
      const j = applyTtlJitter(100);
      expect(j).toBeGreaterThanOrEqual(90);
      expect(j).toBeLessThanOrEqual(110);
    }

    const k1 = cacheKey("user", "uid-1:cases");
    const k2 = cacheKey("user", "uid-2:cases");
    await cache.set(k1, { owner: "uid-1" }, 30, ["user:uid-1"]);
    await cache.set(k2, { owner: "uid-2" }, 30, ["user:uid-2"]);
    await cache.invalidateTag("user:uid-1");
    expect(await cache.get(k1)).toBeNull();
    expect(await cache.get(k2)).toEqual({ owner: "uid-2" });
    expect(perfMockState.callCounts.eval).toBe(1);

    const evalsBeforeBatch = perfMockState.callCounts.eval;
    const rl = await incrementRateLimitBatch([
      { bucketKey: "ip:10.0.0.1", limit: 2, windowMs: 60_000 },
      { bucketKey: "user:uid-1", limit: 2, windowMs: 60_000 },
    ]);
    expect(rl).toHaveLength(2);
    expect(rl?.[0]?.allowed).toBe(true);
    expect(rl?.[1]?.allowed).toBe(true);
    expect(perfMockState.callCounts.eval).toBe(evalsBeforeBatch + 1);
  });

  it("opens breaker on slow/down Redis so subsequent calls and /api/health stay <300ms (~0ms when open)", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://mock.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";
    process.env.REDIS_TIMEOUT_MS = "60";

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    perfMockState.getDelayMs = 2000;
    perfMockState.setDelayMs = 2000;
    perfMockState.pingDelayMs = 2000;

    // 3 failures open the breaker (each capped at ~60ms)
    for (let i = 0; i < 3; i += 1) {
      await cache.get("creditsetu:v1:slow:key");
    }
    warnSpy.mockRestore();

    // Once circuit is open, cache.get and /api/health do not touch Redis and take ~0ms
    const getsAtOpen = perfMockState.callCounts.get;
    const pingsAtOpen = perfMockState.callCounts.ping;

    const getStart = performance.now();
    const missed = await cache.get("creditsetu:v1:slow:key");
    const getElapsed = performance.now() - getStart;
    expect(missed).toBeNull();
    expect(getElapsed).toBeLessThan(15);
    expect(perfMockState.callCounts.get).toBe(getsAtOpen);

    const healthStart = performance.now();
    const healthRes = await getHealth(new Request("http://127.0.0.1:3000/api/health"));
    const healthElapsed = performance.now() - healthStart;
    const healthJson = await healthRes.json();

    expect(healthRes.status).toBe(200);
    expect(healthElapsed).toBeLessThan(300);
    expect(healthRes.headers.get("Server-Timing")).toContain("total;dur=");
    expect(healthJson.cache).toMatchObject({
      driver: "redis",
      ok: false,
      circuit: "open",
    });
    expect(perfMockState.callCounts.ping).toBe(pingsAtOpen);
  });

  it("memoizes verifyIdToken to run once per Request", async () => {
    const token = getSeededBearerToken("user-test-1");
    const req = new Request("http://127.0.0.1:3000/api/cases", {
      headers: { Authorization: `Bearer ${token}` },
    });

    await requireAuth(req, ["user"]);
    await requireAuth(req, ["user"]);
    expect(perfMockState.callCounts.verifyIdToken).toBe(1);
  });

  it("disables artificial connector latency in production mode", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.SIMULATE_CONNECTOR_LATENCY = "true";

    const start = performance.now();
    const out = await runProfileBuildEngine({
      userId: "user-test-1",
      personaRef: "gig-rider",
      scopes: ["upi_summary", "bill_payments"],
    });
    const elapsed = performance.now() - start;

    expect(out.profile.score).not.toBeNull();
    expect(elapsed).toBeLessThan(150);
  });

  it("attaches Server-Timing headers across API routes (200 and error paths) and route files", async () => {
    const userToken = getSeededBearerToken("user-test-1");
    const officerToken = createTestIdToken("officer-test-1", "officer", {
      email: "test-officer@example.test",
      emailVerified: true,
    });
    const adminToken = createTestIdToken("admin-test-1", "admin", {
      email: "test-admin@example.test",
      emailVerified: true,
    });

    const responses = await Promise.all([
      getHealth(new Request("http://127.0.0.1:3000/api/health")),
      getSchemes(),
      getPersonaStats(
        new Request("http://127.0.0.1:3000/api/persona-stats?ref=gig-rider", {
          headers: { Authorization: `Bearer ${userToken}` },
        })
      ),
      getCases(
        new Request("http://127.0.0.1:3000/api/cases", {
          headers: { Authorization: `Bearer ${userToken}` },
        })
      ),
      getProfile(
        new Request("http://127.0.0.1:3000/api/auth/profile", {
          headers: { Authorization: `Bearer ${userToken}` },
        })
      ),
      getOfficerQueue(
        new Request("http://127.0.0.1:3000/api/officer/queue", {
          headers: { Authorization: `Bearer ${officerToken}` },
        })
      ),
      getAdminOverview(
        new Request("http://127.0.0.1:3000/api/admin/overview", {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ),
      getAdminAudit(
        new Request("http://127.0.0.1:3000/api/admin/audit", {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ),
      // Unauthorized error response must still carry Server-Timing
      getCases(new Request("http://127.0.0.1:3000/api/cases")),
    ]);

    for (const res of responses) {
      expect(res.headers.get("Server-Timing")).toBeTruthy();
    }

    // Static check: all 19 API route files reference Server-Timing / timer / runProtectedMutation
    const apiDir = path.resolve(process.cwd(), "app/api");
    const routeFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name === "route.ts") routeFiles.push(full);
      }
    };
    walk(apiDir);
    expect(routeFiles.length).toBeGreaterThanOrEqual(19);
    for (const file of routeFiles) {
      const src = fs.readFileSync(file, "utf8");
      const hasTiming =
        src.includes("createRouteTimer") ||
        src.includes("runProtectedMutation") ||
        src.includes("Server-Timing");
      expect(hasTiming, `${file} missing Server-Timing instrumentation`).toBe(true);
    }
  });
});
