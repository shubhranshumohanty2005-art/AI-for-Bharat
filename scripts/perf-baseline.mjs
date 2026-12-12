#!/usr/bin/env node
/**
 * CreditSetu Performance Baseline & Comparison Runner
 *
 * Usage:
 *   node scripts/perf-baseline.mjs --target prod --label before-prod
 *   node scripts/perf-baseline.mjs --target local --url http://127.0.0.1:3000 --label before-local-prod
 *   node scripts/perf-baseline.mjs --target emulator --url http://127.0.0.1:3000 --label before-emulator
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { performance } from "node:perf_hooks";

function getArg(name, fallback = null) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return fallback;
}

const TARGET = getArg("--target", "local");
const SPAWN_DEV = process.argv.includes("--spawn-dev");
const LABEL = getArg("--label", `${TARGET}-${Date.now()}`);
const RUNS = Math.max(3, Number(getArg("--runs", "20")) || 20);
const BASE_URL = (
  getArg(
    "--url",
    TARGET === "prod"
      ? "https://ai-for-bharat-two.vercel.app"
      : "http://127.0.0.1:3000"
  ) || "http://127.0.0.1:3000"
).replace(/\/+$/, "");

const OUT_DIR = path.resolve(process.cwd(), "perf-results");

function percentile(sortedValues, p) {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1)
  );
  return Number(sortedValues[idx].toFixed(2));
}

function summarize(samples) {
  const ttfbs = samples.map((s) => s.ttfbMs).sort((a, b) => a - b);
  const totals = samples.map((s) => s.totalMs).sort((a, b) => a - b);
  const statuses = Array.from(new Set(samples.map((s) => s.status)));
  const last = samples[samples.length - 1] || {};
  return {
    runs: samples.length,
    statuses,
    ttfbMedianMs: percentile(ttfbs, 50),
    ttfbP95Ms: percentile(ttfbs, 95),
    ttfbMinMs: ttfbs[0] ?? 0,
    ttfbMaxMs: ttfbs[ttfbs.length - 1] ?? 0,
    totalMedianMs: percentile(totals, 50),
    totalP95Ms: percentile(totals, 95),
    bytes: last.bytes ?? 0,
    cacheControl: last.cacheControl ?? "(none)",
    xVercelCache: last.xVercelCache ?? null,
    xVercelId: last.xVercelId ?? null,
    vercelRegions: last.vercelRegions ?? null,
    serverTiming: last.serverTiming ?? null,
  };
}

function parseVercelIdRegions(vercelId) {
  if (!vercelId || typeof vercelId !== "string") return null;
  const parts = vercelId.split("::");
  if (parts.length >= 3) {
    return { edgePop: parts[0], functionRegion: parts[1] };
  }
  if (parts.length === 2) {
    return { edgePop: parts[0], functionRegion: parts[0] };
  }
  return null;
}

async function measureOnce(url, headers = {}) {
  const start = performance.now();
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json, text/html",
      ...headers,
    },
    cache: "no-store",
  });
  const ttfbMs = performance.now() - start;
  const buf = await res.arrayBuffer();
  const totalMs = performance.now() - start;
  const xVercelId = res.headers.get("x-vercel-id");

  return {
    status: res.status,
    ttfbMs: Number(ttfbMs.toFixed(2)),
    totalMs: Number(totalMs.toFixed(2)),
    bytes: buf.byteLength,
    cacheControl: res.headers.get("cache-control") ?? "(none)",
    xVercelCache: res.headers.get("x-vercel-cache"),
    xVercelId,
    vercelRegions: parseVercelIdRegions(xVercelId),
    serverTiming: res.headers.get("server-timing"),
    bodyText:
      url.endsWith("/api/health") && res.status === 200
        ? Buffer.from(buf).toString("utf8")
        : null,
  };
}

async function measureRoute(route, headers = {}, runs = RUNS) {
  const url = `${BASE_URL}${route}`;
  const cold = await measureOnce(url, headers);
  const warmSamples = [];
  for (let i = 0; i < runs; i += 1) {
    warmSamples.push(await measureOnce(url, headers));
  }
  return {
    route,
    cold: {
      status: cold.status,
      ttfbMs: cold.ttfbMs,
      totalMs: cold.totalMs,
      bytes: cold.bytes,
      xVercelCache: cold.xVercelCache,
      xVercelId: cold.xVercelId,
      vercelRegions: cold.vercelRegions,
      serverTiming: cold.serverTiming,
      healthBody: cold.bodyText ? JSON.parse(cold.bodyText) : undefined,
    },
    warm: summarize(warmSamples),
  };
}

async function setupThrowawayEmulatorUsers() {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
  process.env.FIREBASE_AUTH_EMULATOR_HOST = authHost;
  process.env.FIRESTORE_EMULATOR_HOST = firestoreHost;
  process.env.NO_PROXY = "127.0.0.1,localhost";

  const { initializeApp, getApps } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");
  const { getFirestore } = await import("firebase-admin/firestore");

  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "ai-for-bharat-8dee3";

  const app =
    getApps().find((a) => a.name === "perf-baseline") ||
    initializeApp({ projectId }, "perf-baseline");
  const adminAuth = getAuth(app);
  const adminDb = getFirestore(app);

  const runId = Date.now();
  const specs = [
    {
      key: "user",
      uid: `perf-user-${runId}`,
      email: `perf-user-${runId}@example.test`,
      role: "user",
      maskedRef: "usr_***pf",
    },
    {
      key: "officer",
      uid: `perf-officer-${runId}`,
      email: `perf-officer-${runId}@example.test`,
      role: "officer",
      maskedRef: "off_***pf",
    },
    {
      key: "admin",
      uid: `perf-admin-${runId}`,
      email: `perf-admin-${runId}@example.test`,
      role: "admin",
      maskedRef: "adm_***pf",
    },
  ];

  const tokens = {};
  const createdUids = [];

  for (const spec of specs) {
    await adminAuth.createUser({
      uid: spec.uid,
      email: spec.email,
      password: "PerfBaseline#2026",
      emailVerified: true,
      displayName: `Perf ${spec.role}`,
    });
    createdUids.push(spec.uid);
    await adminAuth.setCustomUserClaims(spec.uid, { role: spec.role });
    await adminDb.collection("users").doc(spec.uid).set({
      id: spec.uid,
      role: spec.role,
      maskedRef: spec.maskedRef,
      preferredLang: "en",
      personaRef: spec.role === "user" ? "gig-rider" : null,
      email: spec.email,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    });

    const customToken = await adminAuth.createCustomToken(spec.uid, {
      role: spec.role,
    });
    const signInRes = await fetch(
      `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator-local-api-key`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: customToken, returnSecureToken: true }),
      }
    );
    if (!signInRes.ok) {
      throw new Error(
        `Auth emulator signInWithCustomToken failed (${signInRes.status}): ${await signInRes.text()}`
      );
    }
    const signInJson = await signInRes.json();
    tokens[spec.key] = signInJson.idToken;
  }

  return {
    tokens,
    cleanup: async () => {
      for (const uid of createdUids) {
        await adminAuth.deleteUser(uid).catch(() => {});
        await adminDb.collection("users").doc(uid).delete().catch(() => {});
      }
    },
  };
}

async function startDevServerIfNeeded() {
  if (!SPAWN_DEV) return () => {};
  const port = new URL(BASE_URL).port || "3000";
  const srv = spawn(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["next", "dev", "--hostname", "127.0.0.1", "--port", port],
    {
      stdio: "ignore",
      shell: process.platform === "win32",
      env: {
        ...process.env,
        APP_ENV: "test",
        RATE_LIMIT_PER_MIN: "5000",
        USE_FIREBASE_EMULATOR: "true",
        NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "true",
        FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099",
        FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080",
        NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099",
        NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST: process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080",
      },
    }
  );
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${BASE_URL}/api/health`);
      if (r.ok) break;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return () => {
    try {
      if (process.platform === "win32") {
        execSync(`taskkill /pid ${srv.pid} /T /F`, { stdio: "ignore" });
      } else {
        srv.kill("SIGTERM");
      }
    } catch {
      // ignore
    }
  };
}

async function main() {
  const stopServer = await startDevServerIfNeeded();
  try {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = {
    label: LABEL,
    target: TARGET,
    baseUrl: BASE_URL,
    runs: RUNS,
    recordedAt: new Date().toISOString(),
    routes: [],
  };

  const publicRoutes = ["/", "/login", "/register", "/api/health", "/api/schemes"];
  for (const route of publicRoutes) {
    console.log(`[perf-baseline] Measuring ${route} (${RUNS} warm runs)...`);
    results.routes.push(await measureRoute(route));
  }

  if (TARGET === "emulator") {
    const emu = await setupThrowawayEmulatorUsers();
    try {
      const authRoutes = [
        { route: "/api/auth/profile", token: emu.tokens.user },
        { route: "/api/cases", token: emu.tokens.user },
        { route: "/api/persona-stats?ref=gig-rider", token: emu.tokens.user },
        { route: "/api/schemes", token: emu.tokens.user },
        { route: "/api/officer/queue?filter=all&sort=priority", token: emu.tokens.officer },
        { route: "/api/admin/overview", token: emu.tokens.admin },
        { route: "/api/admin/audit?page=1&limit=25", token: emu.tokens.admin },
      ];
      for (const item of authRoutes) {
        console.log(`[perf-baseline] Measuring ${item.route} (${RUNS} warm runs)...`);
        results.routes.push(
          await measureRoute(`${item.route}`, {
            Authorization: `Bearer ${item.token}`,
          })
        );
      }
    } finally {
      await emu.cleanup();
    }
  }

  const outFile = path.join(OUT_DIR, `${LABEL}.json`);
  fs.writeFileSync(outFile, JSON.stringify(results, null, 2), "utf8");

  console.table(
    results.routes.map((r) => ({
      route: r.route,
      status: r.warm.statuses.join(","),
      coldTtfbMs: r.cold.ttfbMs,
      warmMedianTtfbMs: r.warm.ttfbMedianMs,
      warmP95TtfbMs: r.warm.ttfbP95Ms,
      warmMedianTotalMs: r.warm.totalMedianMs,
      warmP95TotalMs: r.warm.totalP95Ms,
      bytes: r.warm.bytes,
      xVercelCache: r.warm.xVercelCache ?? "-",
      regions: r.warm.vercelRegions
        ? `${r.warm.vercelRegions.edgePop}->${r.warm.vercelRegions.functionRegion}`
        : "-",
      serverTiming: r.warm.serverTiming ?? "-",
    }))
  );
  console.log(`[perf-baseline] Saved to ${outFile}`);
  } finally {
    stopServer();
  }
}

main().catch((err) => {
  console.error("[perf-baseline] Failed:", err);
  process.exitCode = 1;
});
