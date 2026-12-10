import fs from "node:fs";
import path from "node:path";
import {
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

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

export function isEmulatorMode(): boolean {
  if (process.env.USE_FIREBASE_EMULATOR === "false") {
    return false;
  }
  return (
    process.env.USE_FIREBASE_EMULATOR === "true" ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST?.trim()) ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim())
  );
}

function configureEmulatorEnvIfNeeded(): void {
  if (process.env.USE_FIREBASE_EMULATOR === "false") {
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

function loadServiceAccountFromDisk(): ServiceAccount | null {
  const filePath =
    resolveExistingFilePath(process.env.FIREBASE_SERVICE_ACCOUNT_PATH) ??
    resolveExistingFilePath(process.env.GOOGLE_APPLICATION_CREDENTIALS);

  if (!filePath) return null;

  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw) as RawServiceAccountJson;
  const projectId = parsed.project_id ?? parsed.projectId;
  const clientEmail = parsed.client_email ?? parsed.clientEmail;
  const privateKey = parsed.private_key ?? parsed.privateKey;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      `Invalid Firebase service account JSON at ${filePath}: missing project_id, client_email, or private_key`
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey: privateKey.replace(/\\n/g, "\n"),
  };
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
    privateKey: privateKey.replace(/\\n/g, "\n"),
  };
}

function resolveServiceAccount(): ServiceAccount | null {
  return loadServiceAccountFromDisk() ?? loadInlineServiceAccount();
}

export function isFirebaseAdminConfigured(): boolean {
  if (isEmulatorMode()) {
    return true;
  }
  return Boolean(
    resolveExistingFilePath(process.env.FIREBASE_SERVICE_ACCOUNT_PATH) ||
      resolveExistingFilePath(process.env.GOOGLE_APPLICATION_CREDENTIALS) ||
      (process.env.FIREBASE_ADMIN_PROJECT_ID?.trim() &&
        process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim() &&
        process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim())
  );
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

export function getAdminDb(): Firestore {
  const app = getFirebaseAdminApp();
  if (!globalThis.__creditsetuAdminDb) {
    const db = getFirestore(app);
    db.settings({ ignoreUndefinedProperties: true });
    globalThis.__creditsetuAdminDb = db;
  }
  return globalThis.__creditsetuAdminDb;
}
