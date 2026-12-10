import { randomInt } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import { maskActorRef } from "@/lib/audit/sanitize";
import { appendAuditEvent } from "@/lib/db/store";
import { getAdminAuth, getAdminDb, isEmulatorMode } from "@/lib/firebase/admin";
import { loadEnvFiles } from "./seed";

export type StaffRole = "officer" | "admin";

export interface CreateStaffOptions {
  email: string;
  role: StaffRole;
  name: string;
  password?: string;
  rotate: boolean;
  allowEmulator: boolean;
  outPath: string;
}

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // Excludes O, I
const LOWER = "abcdefghijkmnopqrstuvwxyz"; // Excludes l
const DIGITS = "23456789"; // Excludes 0, 1
const SYMBOLS = "!@#%^*-_=+:,.?~"; // Excludes quotes, backtick, $, \, &, |, ;, <, >, space
const ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

const DEFAULT_CREDENTIAL_FILE = ".staff-credentials.local.txt";

const USAGE = [
  "Usage:",
  '  npm run create-staff -- --email <email> --role <officer|admin> --name "<Full Name>" [--password <pw>] [--rotate] [--allow-emulator] [--out <path>]',
].join("\n");

/**
 * Generates a cryptographically secure 24-character password guaranteed to
 * contain uppercase, lowercase, digits, and safe punctuation, excluding ambiguous
 * characters (O/0/l/1/I) and shell-hostile characters (" ' ` $ \ & | ; < > space).
 */
export function generateStrongPassword(length = 24): string {
  if (length < 16) {
    throw new Error("Password length must be at least 16 characters.");
  }

  const pick = (alphabet: string): string => alphabet[randomInt(0, alphabet.length)]!;
  const chars: string[] = [
    pick(UPPER),
    pick(LOWER),
    pick(DIGITS),
    pick(SYMBOLS),
  ];

  while (chars.length < length) {
    chars.push(pick(ALL_CHARS));
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }

  return chars.join("");
}

export function parseCreateStaffArgs(argv: string[]): CreateStaffOptions {
  let email = "";
  let roleRaw = "";
  let name = "";
  let password: string | undefined;
  let rotate = false;
  let allowEmulator = false;
  let outPath = DEFAULT_CREDENTIAL_FILE;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--rotate") {
      rotate = true;
      continue;
    }
    if (arg === "--allow-emulator") {
      allowEmulator = true;
      continue;
    }
    const next = argv[i + 1];
    if (!next) {
      throw new Error(`Missing value for flag ${arg}.\n\n${USAGE}`);
    }
    if (arg === "--email") {
      email = next.trim().toLowerCase();
      i += 1;
      continue;
    }
    if (arg === "--role") {
      roleRaw = next.trim();
      i += 1;
      continue;
    }
    if (arg === "--name") {
      name = next.trim();
      i += 1;
      continue;
    }
    if (arg === "--password") {
      password = next;
      i += 1;
      continue;
    }
    if (arg === "--out") {
      outPath = next.trim();
      i += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}\n\n${USAGE}`);
  }

  if (!email || !email.includes("@")) {
    throw new Error(`Valid --email is required.\n\n${USAGE}`);
  }
  if (roleRaw !== "officer" && roleRaw !== "admin") {
    throw new Error(`--role must be "officer" or "admin".\n\n${USAGE}`);
  }
  if (!name) {
    throw new Error(`--name is required.\n\n${USAGE}`);
  }
  if (password !== undefined && password.length < 12) {
    throw new Error("Provided --password must be at least 12 characters.");
  }

  return {
    email,
    role: roleRaw,
    name,
    password,
    rotate,
    allowEmulator,
    outPath,
  };
}

function isAuthNotFound(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code =
    ("code" in err && (err as { code?: unknown }).code) ||
    ("errorInfo" in err &&
      typeof (err as { errorInfo?: unknown }).errorInfo === "object" &&
      (err as { errorInfo?: { code?: unknown } }).errorInfo?.code);
  return code === "auth/user-not-found";
}

function upsertCredentialRecordFile(
  filePath: string,
  entry: {
    email: string;
    role: StaffRole;
    name: string;
    uid: string;
    password: string;
    rotatedAt: string;
  }
): void {
  const absPath = resolve(process.cwd(), filePath);
  const header =
    "# CREDITSETU LIVE STAFF CREDENTIALS — COPY TO PASSWORD MANAGER AND DELETE THIS FILE\n";

  const lineBlock = [
    `[${entry.role.toUpperCase()}] ${entry.name}`,
    `Email: ${entry.email}`,
    `Password: ${entry.password}`,
    `UID: ${entry.uid}`,
    `UpdatedAt: ${entry.rotatedAt}`,
    "---",
    "",
  ].join("\n");

  if (!existsSync(absPath)) {
    writeFileSync(absPath, `${header}\n${lineBlock}`, {
      encoding: "utf8",
      mode: 0o600,
    });
    return;
  }

  const existing = readFileSync(absPath, "utf8");
  const sections = existing.split("---\n").filter((s) => s.trim().length > 0);
  const filtered = sections.filter(
    (s) => !s.includes(`Email: ${entry.email}`)
  );
  if (filtered.length === 0) {
    writeFileSync(absPath, `${header}\n${lineBlock}`, {
      encoding: "utf8",
      mode: 0o600,
    });
    return;
  }
  const reconstructed =
    filtered.map((s) => `${s.trim()}\n---`).join("\n\n") + `\n\n${lineBlock}`;
  if (!reconstructed.startsWith("# CREDITSETU")) {
    writeFileSync(absPath, `${header}\n${reconstructed}`, {
      encoding: "utf8",
      mode: 0o600,
    });
  } else {
    writeFileSync(absPath, reconstructed, {
      encoding: "utf8",
      mode: 0o600,
    });
  }
  void appendFileSync;
}

export async function provisionStaffAccount(options: CreateStaffOptions): Promise<{
  uid: string;
  email: string;
  role: StaffRole;
  action: "created" | "updated" | "rotated";
  outPath: string;
}> {
  if (isEmulatorMode() && !options.allowEmulator) {
    throw new Error(
      "Refusing to run create-staff against emulator without --allow-emulator. Unset USE_FIREBASE_EMULATOR / emulator hosts or pass USE_FIREBASE_EMULATOR=false to target live Firebase."
    );
  }

  const adminAuth = getAdminAuth();
  const db = getAdminDb();

  let existingUser: Awaited<ReturnType<typeof adminAuth.getUserByEmail>> | null =
    null;
  try {
    existingUser = await adminAuth.getUserByEmail(options.email);
  } catch (err) {
    if (!isAuthNotFound(err)) {
      throw err;
    }
  }

  const resolvedPassword = options.password ?? generateStrongPassword(24);
  let uid: string;
  let action: "created" | "updated" | "rotated";
  let previousRole: string | null = null;

  if (!existingUser) {
    const created = await adminAuth.createUser({
      email: options.email,
      password: resolvedPassword,
      displayName: options.name,
      emailVerified: true,
    });
    uid = created.uid;
    action = "created";
  } else {
    uid = existingUser.uid;
    previousRole =
      typeof existingUser.customClaims?.role === "string"
        ? existingUser.customClaims.role
        : null;
    await adminAuth.updateUser(uid, {
      displayName: options.name,
      emailVerified: true,
      ...(options.rotate || options.password ? { password: resolvedPassword } : {}),
    });
    if (options.rotate) {
      await adminAuth.revokeRefreshTokens(uid);
      action = "rotated";
    } else {
      action = "updated";
    }
  }

  const existingClaims = existingUser?.customClaims ?? {};
  await adminAuth.setCustomUserClaims(uid, {
    ...existingClaims,
    role: options.role,
  });

  const maskedRef = maskActorRef(uid);
  const userRef = db.collection("users").doc(uid);
  const existingDoc = await userRef.get();

  await userRef.set(
    {
      id: uid,
      role: options.role,
      maskedRef,
      fullName: options.name,
      email: options.email,
      emailVerified: true,
      status: "ACTIVE",
      preferredLang: existingDoc.exists
        ? (existingDoc.data()?.preferredLang ?? "en")
        : "en",
      personaRef: existingDoc.exists
        ? (existingDoc.data()?.personaRef ?? null)
        : null,
      authProvider: existingDoc.exists
        ? (existingDoc.data()?.authProvider ?? "password")
        : "password",
      providers: existingDoc.exists
        ? (existingDoc.data()?.providers ?? ["password"])
        : ["password"],
      createdAt: existingDoc.exists
        ? (existingDoc.data()?.createdAt ?? FieldValue.serverTimestamp())
        : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await appendAuditEvent({
    actorType: "admin",
    actorRef: maskedRef,
    role: options.role,
    action:
      action === "rotated"
        ? "STAFF_PASSWORD_ROTATED"
        : action === "created"
          ? "STAFF_PROVISIONED"
          : "STAFF_ROLE_UPDATED",
    modelTier: "none",
    outputSummary: `Staff account ${action} with role=${options.role}`,
    metadata: {
      role: options.role,
      previousRole: previousRole ?? undefined,
      rotated: action === "rotated",
      targetMode: isEmulatorMode() ? "emulator" : "live",
    },
  });

  if (!existingUser || options.rotate || options.password) {
    upsertCredentialRecordFile(options.outPath, {
      email: options.email,
      role: options.role,
      name: options.name,
      uid,
      password: resolvedPassword,
      rotatedAt: new Date().toISOString(),
    });
  }

  return {
    uid,
    email: options.email,
    role: options.role,
    action,
    outPath: options.outPath,
  };
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/create-staff.ts") ||
    process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/create-staff.js"));

if (isDirectExecution) {
  const rawArgs = process.argv.slice(2);
  const allowEmulator = rawArgs.includes("--allow-emulator");
  loadEnvFiles(process.cwd(), { skipEmulatorVars: !allowEmulator });

  Promise.resolve()
    .then(() => parseCreateStaffArgs(rawArgs))
    .then((options) => provisionStaffAccount(options))
    .then((result) => {
      console.log(
        `[create-staff] Success: ${result.action} ${result.role} account uid=${result.uid} (email=${result.email}). Credentials saved locally to ${result.outPath} (never printed to stdout).`
      );
      process.exit(0);
    })
    .catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[create-staff] Error: ${msg}`);
      process.exit(1);
    });
}
