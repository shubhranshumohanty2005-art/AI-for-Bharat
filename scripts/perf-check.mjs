#!/usr/bin/env node
import { performance } from "node:perf_hooks";

const DEFAULT_BASE_URL = "http://127.0.0.1:3000";
const ROUTES = ["/", "/login", "/api/health", "/api/schemes"];

function resolveBaseUrl() {
  const flagIndex = process.argv.indexOf("--url");
  if (flagIndex !== -1 && process.argv[flagIndex + 1]) {
    return process.argv[flagIndex + 1].replace(/\/+$/, "");
  }
  const envUrl = process.env.PERF_BASE_URL?.trim();
  return (envUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

async function measureRoute(url) {
  const start = performance.now();
  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json, text/html" },
    cache: "no-store",
  });
  const ttfbMs = performance.now() - start;
  const body = await res.arrayBuffer();
  const totalMs = performance.now() - start;

  return {
    status: res.status,
    ttfbMs: Number(ttfbMs.toFixed(1)),
    totalMs: Number(totalMs.toFixed(1)),
    bytes: body.byteLength,
    cacheControl: res.headers.get("cache-control") ?? "(none)",
  };
}

async function main() {
  const baseUrl = resolveBaseUrl();
  console.log(`[perf-check] Measuring cold vs warm latency against ${baseUrl}`);

  const results = [];
  for (const route of ROUTES) {
    const target = `${baseUrl}${route}`;
    const cold = await measureRoute(target);
    const warm1 = await measureRoute(target);
    const warm2 = await measureRoute(target);
    const warmAvgTtfb = Number(((warm1.ttfbMs + warm2.ttfbMs) / 2).toFixed(1));
    const warmAvgTotal = Number(((warm1.totalMs + warm2.totalMs) / 2).toFixed(1));

    results.push({
      route,
      status: cold.status,
      coldTtfbMs: cold.ttfbMs,
      warmAvgTtfbMs: warmAvgTtfb,
      coldTotalMs: cold.totalMs,
      warmAvgTotalMs: warmAvgTotal,
      bytes: warm2.bytes,
      cacheControl: warm2.cacheControl,
    });
  }

  console.table(results);
}

main().catch((err) => {
  console.error("[perf-check] Failed:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
