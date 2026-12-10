import fs from "node:fs";
import path from "node:path";
import { ROLES, type Role } from "@/lib/contracts";
import { maskActorRef } from "@/lib/audit/sanitize";
import { appendAuditEvent, ensureUser, updateUserProfile } from "@/lib/db/store";
import { getAdminAuth } from "@/lib/firebase/admin";

const USAGE = [
  "Usage:",
  "  npx tsx scripts/set-role.ts --email <email> --role <user|officer|admin>",
  "  npx tsx scripts/set-role.ts --uid <uid> --role <user|officer|admin>",
].join("\n");

export interface SetRoleOptions {
  email?: string;
  uid?: string;
  role: Role;
}

function loadEnvFiles(): void {
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      if (!key || process.env[key] !== undefined) continue;
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

function isValidRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function parseSetRoleArgs(argv: string[]): SetRoleOptions {
  let email: string | undefined;
  let uid: string | undefined;
  let roleRaw: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === "--help" || arg === "-h") {
      throw new Error(USAGE);
    }

    if (arg.startsWith("--email=")) {
      email = arg.slice("--email=".length).trim();
      continue;
    }
    if (arg.startsWith("--uid=")) {
      uid = arg.slice("--uid=".length).trim();
      continue;
    }
    if (arg.startsWith("--role=")) {
      roleRaw = arg.slice("--role=".length).trim();
      continue;
    }

    if (arg === "--email" || arg === "--uid" || arg === "--role") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(`Missing value for ${arg}.\n\n${USAGE}`);
      }
      if (arg === "--email") email = next.trim();
      if (arg === "--uid") uid = next.trim();
      if (arg === "--role") roleRaw = next.trim();
      i += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${arg}\n\n${USAGE}`);
  }

  if (!email && !uid) {
    throw new Error(`Either --email or --uid is required.\n\n${USAGE}`);
  }
  if (email && uid) {
    throw new Error(`Specify either --email or --uid, not both.\n\n${USAGE}`);
  }
  if (!roleRaw || !isValidRole(roleRaw)) {
    throw new Error(
      `Invalid or missing --role (${roleRaw ?? "none"}). Allowed values: ${ROLES.join(", ")}.\n\n${USAGE}`
    );
  }

  return {
    ...(email ? { email } : {}),
    ...(uid ? { uid } : {}),
    role: roleRaw,
  };
}

export async function assignUserRole(options: SetRoleOptions): Promise<{
  uid: string;
  email: string | null;
  role: Role;
}> {
  const adminAuth = getAdminAuth();
  const userRecord = options.uid
    ? await adminAuth.getUser(options.uid)
    : await adminAuth.getUserByEmail(options.email ?? "");

  const existingClaims = userRecord.customClaims ?? {};
  await adminAuth.setCustomUserClaims(userRecord.uid, {
    ...existingClaims,
    role: options.role,
  });

  const email = userRecord.email ?? null;
  await ensureUser({
    id: userRecord.uid,
    role: options.role,
    maskedRef: maskActorRef(userRecord.uid),
    email,
    fullName: userRecord.displayName ?? null,
  });

  await updateUserProfile(userRecord.uid, {
    role: options.role,
    email,
  });

  await appendAuditEvent({
    actorType: "admin",
    actorRef: maskActorRef(userRecord.uid),
    role: options.role,
    action: "STAFF_ROLE_UPDATED",
    modelTier: "none",
    outputSummary: `Role updated to ${options.role}`,
    metadata: {
      previousRole:
        typeof existingClaims.role === "string" ? existingClaims.role : null,
      newRole: options.role,
    },
  });

  return {
    uid: userRecord.uid,
    email,
    role: options.role,
  };
}

const entryFile = process.argv[1];
const isDirectExecution =
  typeof entryFile === "string" &&
  (entryFile.endsWith("set-role.ts") || entryFile.endsWith("set-role.js"));

if (isDirectExecution) {
  loadEnvFiles();
  Promise.resolve()
    .then(() => parseSetRoleArgs(process.argv.slice(2)))
    .then((options) => assignUserRole(options))
    .then((result) => {
      console.log(
        `[set-role] Role updated to "${result.role}" for uid=${result.uid} (email=${result.email ?? "none"}) in Firebase custom claims and Firestore users/${result.uid}.`
      );
      process.exit(0);
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[set-role] Error: ${message}`);
      process.exit(1);
    });
}
