#!/usr/bin/env node
import path from "node:path";
import { pathToFileURL } from "node:url";

export const LEAKED_EMULATOR_ENV_VARS = [
  "USE_FIREBASE_EMULATOR",
  "NEXT_PUBLIC_USE_FIREBASE_EMULATOR",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIRESTORE_EMULATOR_HOST",
  "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST",
  "NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST",
];

export const REQUIRED_PUBLIC_FIREBASE_VARS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];

/**
 * Sanitizes leaked emulator env vars on Vercel builds (warns + deletes, exits 0)
 * and fails ONLY when required Firebase Web config variables are missing.
 */
export function checkAndSanitizeProdEnv(env = process.env, logger = console) {
  const isVercel = env.VERCEL === "1" || env.VERCEL === "true";
  if (!isVercel) {
    logger.log("[prebuild] Skipping Vercel production env guard (VERCEL !== '1').");
    return { ok: true, warnings: [], errors: [], strippedVars: [] };
  }

  const warnings = [];
  const strippedVars = [];
  const errors = [];

  for (const name of LEAKED_EMULATOR_ENV_VARS) {
    const raw = env[name];
    if (raw !== undefined && String(raw).trim().length > 0) {
      warnings.push(
        `Leaked emulator env var detected in Vercel build (${name}) — stripped/ignored; next.config.ts forces client emulator flags off.`
      );
      strippedVars.push(name);
    }
    delete env[name];
  }

  for (const name of REQUIRED_PUBLIC_FIREBASE_VARS) {
    if (!env[name] || String(env[name]).trim().length === 0) {
      errors.push(`Missing required Firebase web config env var: ${name}`);
    }
  }

  const hasAdminJson =
    Boolean(String(env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim()) ||
    Boolean(String(env.FIREBASE_SERVICE_ACCOUNT_BASE64 || "").trim()) ||
    Boolean(String(env.FIREBASE_SERVICE_ACCOUNT_PATH || "").trim()) ||
    Boolean(String(env.GOOGLE_APPLICATION_CREDENTIALS || "").trim());

  const missingAdminInline = [
    "FIREBASE_ADMIN_PROJECT_ID",
    "FIREBASE_ADMIN_CLIENT_EMAIL",
    "FIREBASE_ADMIN_PRIVATE_KEY",
  ].filter((name) => !env[name] || String(env[name]).trim().length === 0);

  if (!hasAdminJson && missingAdminInline.length > 0) {
    warnings.push(
      `Missing Firebase Admin env vars (${missingAdminInline.join(", ")}); /api/health will report missingEnv until configured in Vercel.`
    );
  }

  const hasRedisUrl =
    Boolean(String(env.UPSTASH_REDIS_REST_URL || "").trim()) ||
    Boolean(String(env.KV_REST_API_URL || "").trim());
  const hasRedisToken =
    Boolean(String(env.UPSTASH_REDIS_REST_TOKEN || "").trim()) ||
    Boolean(String(env.KV_REST_API_TOKEN || "").trim());

  if (!hasRedisUrl || !hasRedisToken) {
    const missingRedis = [
      ...(!hasRedisUrl ? ["UPSTASH_REDIS_REST_URL"] : []),
      ...(!hasRedisToken ? ["UPSTASH_REDIS_REST_TOKEN"] : []),
    ];
    warnings.push(
      `Optional Redis cache env vars not configured (${missingRedis.join(", ")}); runtime will use bounded in-memory LRU and Firestore rate limiting.`
    );
  }

  for (const warn of warnings) {
    logger.warn(`[prebuild] WARNING: ${warn}`);
  }

  if (errors.length > 0) {
    logger.error("[prebuild] Vercel Firebase web config check FAILED:");
    for (const err of errors) {
      logger.error(`  - ${err}`);
    }
    return { ok: false, warnings, errors, strippedVars };
  }

  logger.log(
    "[prebuild] Vercel Firebase environment guard PASSED (emulator vars stripped, required web config present)."
  );
  return { ok: true, warnings, errors, strippedVars };
}

const isMain =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const result = checkAndSanitizeProdEnv(process.env, console);
  if (!result.ok) {
    process.exit(1);
  }
}
