import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import {
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";

const DEFAULT_FIREBASE_PROJECT_ID = "ai-for-bharat-8dee3";
const DEFAULT_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
const DEFAULT_FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";

interface RawServiceAccountJson {
  project_id?: string;
  client_email?: string;
  private_key?: string;
  projectId?: string;
  clientEmail?: string;
  privateKey?: string;
}

declare global {
  var __creditsetuAdminDb: Firestore | undefined;
}

let serverEmulatorWarned = false;

export function isVercelRuntime(): boolean {
  const raw = process.env.VERCEL?.trim();
  return (
    raw === "1" ||
    raw === "true" ||
    Boolean(process.env.VERCEL_ENV?.trim())
  );
}

export function isEmulatorMode(): boolean {
  if (process.env.USE_FIREBASE_EMULATOR === "false") {
    return false;
  }
  if (isVercelRuntime() || process.env.NODE_ENV === "production") {
    return false;
  }
  return (
    process.env.USE_FIREBASE_EMULATOR === "true" ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST?.trim()) ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim())
  );
}

function configureEmulatorEnvIfNeeded(): void {
  if (!isEmulatorMode()) {
    if (
      (isVercelRuntime() || process.env.NODE_ENV === "production") &&
      (process.env.USE_FIREBASE_EMULATOR === "true" ||
        process.env.FIRESTORE_EMULATOR_HOST ||
        process.env.FIREBASE_AUTH_EMULATOR_HOST) &&
      !serverEmulatorWarned
    ) {
      serverEmulatorWarned = true;
      console.warn(
        "[Firebase Admin] Emulator flags/hosts ignored in production or Vercel runtime."
      );
    }
    delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
    delete process.env.FIRESTORE_EMULATOR_HOST;
    return;
  }
  if (process.env.USE_FIREBASE_EMULATOR === "true") {
    if (!process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim()) {
      process.env.FIREBASE_AUTH_EMULATOR_HOST = DEFAULT_AUTH_EMULATOR_HOST;
    }
    if (!process.env.FIRESTORE_EMULATOR_HOST?.trim()) {
      process.env.FIRESTORE_EMULATOR_HOST = DEFAULT_FIRESTORE_EMULATOR_HOST;
    }
    const existingNoProxy = process.env.NO_PROXY || process.env.no_proxy || "";
    const parts = existingNoProxy
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const host of ["127.0.0.1", "localhost"]) {
      if (!parts.includes(host)) parts.push(host);
    }
    const mergedNoProxy = parts.join(",");
    process.env.NO_PROXY = mergedNoProxy;
    process.env.no_proxy = mergedNoProxy;
  }
}

export function getFirebaseProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.FIREBASE_ADMIN_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    DEFAULT_FIREBASE_PROJECT_ID
  );
}

function resolveExistingFilePath(rawPath: string | undefined): string | null {
  const trimmed = rawPath?.trim();
  if (!trimmed) return null;
  const resolved = path.isAbsolute(trimmed)
    ? trimmed
    : path.resolve(process.cwd(), trimmed);
  return fs.existsSync(resolved) ? resolved : null;
}

function normalizePrivateKey(rawKey: string): string {
  let key = rawKey.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n");
}

function parseServiceAccountJsonString(rawJson: string, sourceLabel: string): ServiceAccount {
  let text = rawJson.trim();
  if (!text.startsWith("{")) {
    text = Buffer.from(text, "base64").toString("utf8");
  }
  const parsed = JSON.parse(text) as RawServiceAccountJson;
  const projectId = parsed.project_id ?? parsed.projectId;
  const clientEmail = parsed.client_email ?? parsed.clientEmail;
  const privateKey = parsed.private_key ?? parsed.privateKey;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      `Invalid Firebase service account JSON (${sourceLabel}): missing project_id, client_email, or private_key`
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey: normalizePrivateKey(privateKey),
  };
}

function loadServiceAccountFromDisk(): ServiceAccount | null {
  const filePath =
    resolveExistingFilePath(process.env.FIREBASE_SERVICE_ACCOUNT_PATH) ??
    resolveExistingFilePath(process.env.GOOGLE_APPLICATION_CREDENTIALS);

  if (!filePath) return null;

  const raw = fs.readFileSync(filePath, "utf8");
  return parseServiceAccountJsonString(raw, filePath);
}

function loadServiceAccountFromJsonEnv(): ServiceAccount | null {
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim();
  if (b64) {
    return parseServiceAccountJsonString(b64, "FIREBASE_SERVICE_ACCOUNT_BASE64");
  }
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    return parseServiceAccountJsonString(rawJson, "FIREBASE_SERVICE_ACCOUNT_JSON");
  }
  return null;
}

function loadInlineServiceAccount(): ServiceAccount | null {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim();

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return {
    projectId,
    clientEmail,
    privateKey: normalizePrivateKey(privateKey),
  };
}

function resolveServiceAccount(): ServiceAccount | null {
  return (
    loadServiceAccountFromDisk() ??
    loadServiceAccountFromJsonEnv() ??
    loadInlineServiceAccount()
  );
}

export function getMissingProductionEnvVars(): string[] {
  const missing: string[] = [];
  const requiredPublic = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
  ] as const;

  for (const name of requiredPublic) {
    if (!process.env[name]?.trim()) {
      missing.push(name);
    }
  }

  let hasValidServiceAccount = false;
  try {
    hasValidServiceAccount = resolveServiceAccount() !== null;
  } catch {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim()) {
      missing.push("FIREBASE_SERVICE_ACCOUNT_BASE64");
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
      missing.push("FIREBASE_SERVICE_ACCOUNT_JSON");
    } else {
      missing.push("FIREBASE_SERVICE_ACCOUNT_PATH");
    }
    return missing;
  }

  if (!hasValidServiceAccount) {
    if (!process.env.FIREBASE_ADMIN_PROJECT_ID?.trim()) {
      missing.push("FIREBASE_ADMIN_PROJECT_ID");
    }
    if (!process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim()) {
      missing.push("FIREBASE_ADMIN_CLIENT_EMAIL");
    }
    if (!process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim()) {
      missing.push("FIREBASE_ADMIN_PRIVATE_KEY");
    }
  }

  return missing;
}

export function isFirebaseAdminConfigured(): boolean {
  if (isEmulatorMode()) {
    return true;
  }
  try {
    return resolveServiceAccount() !== null;
  } catch {
    return false;
  }
}

export function getFirebaseAdminApp(): App {
  configureEmulatorEnvIfNeeded();

  const existing = getApps()[0];
  if (existing) {
    return existing;
  }

  const projectId = getFirebaseProjectId();
  const serviceAccount = resolveServiceAccount();

  if (serviceAccount) {
    return initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId ?? projectId,
    });
  }

  if (isEmulatorMode()) {
    return initializeApp({ projectId });
  }

  throw new Error(
    "Firebase Admin SDK is not configured. Set USE_FIREBASE_EMULATOR=true, FIREBASE_SERVICE_ACCOUNT_PATH, or FIREBASE_ADMIN_* credentials."
  );
}

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

let cachedFirestoreModule: typeof import("firebase-admin/firestore") | undefined;
let registeredGetFirestore: ((app: App) => Firestore) | undefined;

export function registerAdminFirestoreGetter(getter: (app: App) => Firestore): void {
  registeredGetFirestore = getter;
}

function getFirestoreGetter(): (app: App) => Firestore {
  if (registeredGetFirestore) {
    return registeredGetFirestore;
  }
  if (!cachedFirestoreModule) {
    const req = createRequire(import.meta.url);
    cachedFirestoreModule = req("firebase-admin/firestore") as typeof import("firebase-admin/firestore");
  }
  return cachedFirestoreModule.getFirestore;
}

export function getAdminDb(): Firestore {
  const app = getFirebaseAdminApp();
  if (!globalThis.__creditsetuAdminDb) {
    const getFirestoreFn = getFirestoreGetter();
    const db = getFirestoreFn(app);
    db.settings({ ignoreUndefinedProperties: true });
    globalThis.__creditsetuAdminDb = db;
  }
  return globalThis.__creditsetuAdminDb;
}
