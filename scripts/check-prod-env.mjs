#!/usr/bin/env node

/**
 * Vercel production build guard (runs in `prebuild` only when VERCEL === "1").
 * Prevents `NEXT_PUBLIC_USE_FIREBASE_EMULATOR` or emulator host env vars from
 * being inlined into a production/preview client bundle, and verifies required
 * Firebase env vars are present without printing any secret values.
 */

if (process.env.VERCEL !== "1") {
  console.log("[prebuild] Skipping Vercel production env guard (VERCEL !== 1).");
  process.exit(0);
}

const errors = [];

const forbiddenTrueFlags = [
  "NEXT_PUBLIC_USE_FIREBASE_EMULATOR",
  "USE_FIREBASE_EMULATOR",
];

for (const name of forbiddenTrueFlags) {
  if ((process.env[name] || "").trim().toLowerCase() === "true") {
    errors.push(`Forbidden emulator flag enabled in Vercel build: ${name}`);
  }
}

const forbiddenHostVars = [
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIRESTORE_EMULATOR_HOST",
  "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST",
  "NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST",
];

for (const name of forbiddenHostVars) {
  if ((process.env[name] || "").trim().length > 0) {
    errors.push(`Forbidden emulator host variable set in Vercel build: ${name}`);
  }
}

const requiredPublicVars = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];

for (const name of requiredPublicVars) {
  if ((process.env[name] || "").trim().length === 0) {
    errors.push(`Missing required Firebase client env var: ${name}`);
  }
}

const hasAdminJson =
  Boolean((process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim()) ||
  Boolean((process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || "").trim()) ||
  Boolean((process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "").trim()) ||
  Boolean((process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim());

const requiredInlineAdminVars = [
  "FIREBASE_ADMIN_PROJECT_ID",
  "FIREBASE_ADMIN_CLIENT_EMAIL",
  "FIREBASE_ADMIN_PRIVATE_KEY",
];

if (!hasAdminJson) {
  for (const name of requiredInlineAdminVars) {
    if ((process.env[name] || "").trim().length === 0) {
      errors.push(`Missing required Firebase Admin env var: ${name}`);
    }
  }
}

if (errors.length > 0) {
  console.error("[prebuild] Vercel Firebase environment check FAILED:");
  for (const line of errors) {
    console.error(`  - ${line}`);
  }
  console.error(
    "[prebuild] Remove emulator flags/hosts and configure production Firebase keys in Vercel Project Settings -> Environment Variables, then redeploy without Build Cache."
  );
  process.exit(1);
}

console.log(
  "[prebuild] Vercel Firebase environment guard PASSED (emulator flags absent, required vars present)."
);
