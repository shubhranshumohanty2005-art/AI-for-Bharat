import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Auth } from "firebase-admin/auth";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { maskActorRef } from "@/lib/audit/sanitize";
import type { AuditEvent, Lang, Role } from "@/lib/contracts";
import {
  createSeedDataset,
  type SeedCase,
  type SeedConsent,
  type SeedReferral,
} from "@/lib/db/seed-data";

const ALL_COLLECTIONS = [
  "users",
  "helpers",
  "consents",
  "profiles",
  "cases",
  "referrals",
  "officer_actions",
  "audit_log",
  "idempotency_keys",
  "rate_limits",
] as const;

const BATCH_SIZE = 400;

export interface SeedAuthUserSpec {
  uid: string;
  email: string;
  password: string;
  role: Role;
  displayName: string;
  personaRef: string | null;
  preferredLang: Lang;
  userCategory: string | null;
  maskedRef: string;
}

export const SEED_AUTH_USERS: readonly SeedAuthUserSpec[] = [
  {
    uid: "user-demo-1",
    email: "arjun@creditsetu.demo",
    password: "CreditSetu@2026",
    role: "user",
    displayName: "Arjun Behera",
    personaRef: "gig-rider",
    preferredLang: "en",
    userCategory: "gig_worker",
    maskedRef: "usr_***d1",
  },
  {
    uid: "user-demo-2",
    email: "lakshmi@creditsetu.demo",
    password: "CreditSetu@2026",
    role: "user",
    displayName: "Lakshmi Devi",
    personaRef: "small-farmer",
    preferredLang: "hi",
    userCategory: "farmer",
    maskedRef: "usr_***d2",
  },
  {
    uid: "user-demo-3",
    email: "meera@creditsetu.demo",
    password: "CreditSetu@2026",
    role: "user",
    displayName: "Meera Nayak",
    personaRef: "inconsistent-data",
    preferredLang: "or",
    userCategory: "other",
    maskedRef: "usr_***d3",
  },
  {
    uid: "officer-demo-1",
    email: "officer1@creditsetu.demo",
    password: "CreditSetu@2026",
    role: "officer",
    displayName: "Rohan Verma (Officer)",
    personaRef: null,
    preferredLang: "en",
    userCategory: null,
    maskedRef: "off_***d1",
  },
  {
    uid: "officer-demo-2",
    email: "officer2@creditsetu.demo",
    password: "CreditSetu@2026",
    role: "officer",
    displayName: "Priya Patra (Officer)",
    personaRef: null,
    preferredLang: "or",
    userCategory: null,
    maskedRef: "off_***d2",
  },
  {
    uid: "admin-demo-1",
    email: "admin@creditsetu.demo",
    password: "CreditSetu@2026",
    role: "admin",
    displayName: "Ananya Rao (Admin)",
    personaRef: null,
    preferredLang: "en",
    userCategory: null,
    maskedRef: "adm_***d1",
  },
] as const;

/**
 * Zero-dependency `.env.local` / `.env` loader.
 * Loaded in precedence order (.env.local first, then .env) with `??=` so CLI env vars win.
 */
export function loadEnvFiles(cwd = process.cwd()): void {
  const candidates = [".env.local", ".env"];
  for (const filename of candidates) {
    const filePath = resolve(cwd, filename);
    if (!existsSync(filePath)) continue;

    const raw = readFileSync(filePath, "utf8");
    for (const rawLine of raw.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const withoutExport = trimmed.startsWith("export ")
        ? trimmed.slice("export ".length).trim()
        : trimmed;
      const eqIndex = withoutExport.indexOf("=");
      if (eqIndex <= 0) continue;

      const key = withoutExport.slice(0, eqIndex).trim();
      if (!key) continue;

      let value = withoutExport.slice(eqIndex + 1).trim();
      const quoteChar = value[0];
      if ((quoteChar === '"' || quoteChar === "'") && value.endsWith(quoteChar) && value.length >= 2) {
        value = value.slice(1, -1);
        if (quoteChar === '"') {
          value = value.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\"/g, '"');
        }
      } else {
        const inlineCommentIdx = value.search(/\s+#/);
        if (inlineCommentIdx !== -1) {
          value = value.slice(0, inlineCommentIdx).trim();
        }
      }

      process.env[key] ??= value;
    }
  }
}

function toTimestamp(isoOrDate: string | Date): Timestamp {
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid timestamp value: ${String(isoOrDate)}`);
  }
  return Timestamp.fromDate(date);
}

function isAuthErrorCode(err: unknown, code: string): boolean {
  if (typeof err !== "object" || err === null) return false;
  if ("code" in err && typeof (err as { code: unknown }).code === "string") {
    return (err as { code: string }).code === code;
  }
  if (
    "errorInfo" in err &&
    typeof (err as { errorInfo: unknown }).errorInfo === "object" &&
    (err as { errorInfo: unknown }).errorInfo !== null &&
    "code" in (err as { errorInfo: { code: unknown } }).errorInfo
  ) {
    return (err as { errorInfo: { code: unknown } }).errorInfo.code === code;
  }
  return false;
}

async function clearCollectionInBatches(db: Firestore, collectionName: string): Promise<number> {
  let deleted = 0;
  while (true) {
    const snapshot = await db.collection(collectionName).limit(BATCH_SIZE).get();
    if (snapshot.empty) break;

    const batch = db.batch();
    for (const docSnap of snapshot.docs) {
      batch.delete(docSnap.ref);
    }
    await batch.commit();
    deleted += snapshot.size;
  }
  return deleted;
}

export interface PendingDocWrite {
  collection: string;
  id: string;
  data: Record<string, unknown>;
}

export async function writeDocsInBatches(
  db: Firestore,
  writes: readonly PendingDocWrite[]
): Promise<void> {
  for (let i = 0; i < writes.length; i += BATCH_SIZE) {
    const chunk = writes.slice(i, i + BATCH_SIZE);
    const batch = db.batch();
    for (const item of chunk) {
      const ref = db.collection(item.collection).doc(item.id);
      batch.set(ref, item.data, { merge: true });
    }
    await batch.commit();
  }
}

async function deleteSeedAuthUsers(auth: Auth): Promise<number> {
  let deleted = 0;
  for (const spec of SEED_AUTH_USERS) {
    let deletedThisSpec = false;
    try {
      await auth.getUser(spec.uid);
      await auth.deleteUser(spec.uid);
      deleted++;
      deletedThisSpec = true;
    } catch (err) {
      if (!isAuthErrorCode(err, "auth/user-not-found")) {
        throw err;
      }
    }

    if (!deletedThisSpec) {
      try {
        const byEmail = await auth.getUserByEmail(spec.email);
        await auth.deleteUser(byEmail.uid);
        deleted++;
      } catch (err) {
        if (!isAuthErrorCode(err, "auth/user-not-found")) {
          throw err;
        }
      }
    }
  }
  return deleted;
}

async function upsertSeedAuthUsers(
  auth: Auth
): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;

  for (const spec of SEED_AUTH_USERS) {
    let existsByUid = false;
    try {
      await auth.getUser(spec.uid);
      existsByUid = true;
    } catch (err) {
      if (!isAuthErrorCode(err, "auth/user-not-found")) {
        throw err;
      }
    }

    if (existsByUid) {
      await auth.updateUser(spec.uid, {
        email: spec.email,
        password: spec.password,
        displayName: spec.displayName,
        emailVerified: true,
      });
      await auth.setCustomUserClaims(spec.uid, { role: spec.role });
      updated++;
      continue;
    }

    // If an account with the same email exists under a different UID, remove it so the
    // deterministic UID can be assigned and stay aligned with seeded Firestore references.
    try {
      const existingByEmail = await auth.getUserByEmail(spec.email);
      if (existingByEmail.uid !== spec.uid) {
        await auth.deleteUser(existingByEmail.uid);
      }
    } catch (err) {
      if (!isAuthErrorCode(err, "auth/user-not-found")) {
        throw err;
      }
    }

    await auth.createUser({
      uid: spec.uid,
      email: spec.email,
      password: spec.password,
      displayName: spec.displayName,
      emailVerified: true,
    });
    await auth.setCustomUserClaims(spec.uid, { role: spec.role });
    created++;
  }

  return { created, updated };
}

function buildWithdrawnSupplement(nowMs: number): {
  consent: SeedConsent;
  caseItem: SeedCase;
  auditEvent: AuditEvent;
} {
  const hours = (h: number) => new Date(nowMs + h * 3600_000).toISOString();
  const days = (d: number) => new Date(nowMs + d * 86400_000).toISOString();
  const consentId = "11111111-1111-4111-8111-111111111107";
  const caseId = "33333333-3333-4333-8333-333333333307";

  return {
    consent: {
      id: consentId,
      userId: "user-demo-1",
      scopes: ["upi_summary"],
      purpose: "Exploratory working-capital check (subsequently withdrawn by borrower)",
      dataTypes: ["MONTHLY_INFLOW_OUTFLOW"],
      fiTypes: ["UPI"],
      validFrom: hours(-24),
      validTo: days(89),
      status: "WITHDRAWN",
      lang: "en",
      helperId: null,
      withdrawnAt: hours(-5),
      createdAt: hours(-24),
    },
    caseItem: {
      id: caseId,
      userId: "user-demo-1",
      consentId,
      profileId: null,
      personaRef: "gig-rider",
      lang: "en",
      status: "WITHDRAWN",
      userQuery: "Checking short-term scooter repair credit options",
      helperId: null,
      assistedMode: false,
      explanation: null,
      aiTier: "none",
      confidence: null,
      needsHuman: false,
      escalationReason: null,
      timeline: [
        { status: "SUBMITTED", at: hours(-24), note: "Case initiated" },
        { status: "CONSENT_RECORDED", at: hours(-24), note: "Consent recorded" },
        { status: "WITHDRAWN", at: hours(-5), note: "Consent withdrawn; derived profile purged" },
      ],
      slaDueAt: hours(0),
      slaBreached: false,
      createdAt: hours(-24),
      updatedAt: hours(-5),
    },
    auditEvent: {
      id: "66666666-6666-4666-8666-666666666605",
      ts: hours(-5),
      actorType: "user",
      actorRef: "usr_***d1",
      role: "user",
      action: "CONSENT_WITHDRAWN",
      caseId,
      modelTier: "none",
      confidence: null,
      inputHash: "seed-hash-c7-withdraw",
      outputSummary: "Borrower withdrew consent; associated profile deleted and case closed",
      metadata: { consentId, deletedProfilesCount: 1, synthetic: true },
    },
  };
}

function printCredentialsTable(): void {
  const rows = SEED_AUTH_USERS.map((u) => ({
    Email: u.email,
    Password: u.password,
    Role: u.role,
    UID: u.uid,
  }));

  const headers: Array<keyof (typeof rows)[number]> = ["Email", "Password", "Role", "UID"];
  const widths = headers.map((h) =>
    Math.max(h.length, ...rows.map((r) => r[h].length))
  );

  const formatRow = (vals: string[]) =>
    vals.map((val, idx) => val.padEnd(widths[idx] ?? val.length)).join(" | ");

  const divider = widths.map((w) => "-".repeat(w)).join("-+-");
  console.log("\n[seed] Demo Credentials:");
  console.log(formatRow(headers));
  console.log(divider);
  for (const row of rows) {
    console.log(formatRow(headers.map((h) => row[h])));
  }
}

export interface SeedRunResult {
  mode: "firestore" | "firestore-emulator";
  reset: boolean;
  clearedDocs: Record<string, number>;
  auth: {
    deleted: number;
    created: number;
    updated: number;
  };
  counts: {
    users: number;
    helpers: number;
    consents: number;
    profiles: number;
    cases: number;
    referrals: number;
    officerActions: number;
    auditLogs: number;
  };
}

export async function runSeed(options: { reset?: boolean } = {}): Promise<SeedRunResult> {
  loadEnvFiles();

  const { getAdminAuth, getAdminDb, isEmulatorMode } = await import("@/lib/firebase/admin");
  const auth = getAdminAuth();
  const db = getAdminDb();
  const emulator = isEmulatorMode();
  const reset = Boolean(options.reset);

  const clearedDocs: Record<string, number> = {};
  let deletedAuthCount = 0;

  if (reset) {
    console.log("[seed] --reset enabled: clearing all 10 Firestore collections and seeded Auth users...");
    for (const col of ALL_COLLECTIONS) {
      clearedDocs[col] = await clearCollectionInBatches(db, col);
    }
    deletedAuthCount = await deleteSeedAuthUsers(auth);
  }

  const authSummary = await upsertSeedAuthUsers(auth);

  const nowMs = Date.now();
  const nowTs = Timestamp.fromMillis(nowMs);
  const dataset = createSeedDataset(nowMs);

  // Guarantee WITHDRAWN status is represented in seeded consents/cases/audit_log.
  const hasWithdrawnCase = dataset.cases.some((c) => c.status === "WITHDRAWN");
  const consentsList: SeedConsent[] = [...dataset.consents];
  const casesList: SeedCase[] = [...dataset.cases];
  const auditLogsList: AuditEvent[] = [...dataset.auditLogs];

  if (!hasWithdrawnCase) {
    const withdrawn = buildWithdrawnSupplement(nowMs);
    consentsList.push(withdrawn.consent);
    casesList.push(withdrawn.caseItem);
    auditLogsList.push(withdrawn.auditEvent);
  }

  const datasetUserMap = new Map(dataset.users.map((u) => [u.id, u]));
  const userMaskedRefMap = new Map<string, string>();
  const writes: PendingDocWrite[] = [];

  for (const spec of SEED_AUTH_USERS) {
    const existingSeedUser = datasetUserMap.get(spec.uid);
    const maskedRef = existingSeedUser?.maskedRef ?? spec.maskedRef ?? maskActorRef(spec.uid);
    userMaskedRefMap.set(spec.uid, maskedRef);

    writes.push({
      collection: "users",
      id: spec.uid,
      data: {
        id: spec.uid,
        role: spec.role,
        maskedRef,
        preferredLang: spec.preferredLang,
        personaRef: spec.personaRef,
        fullName: spec.displayName,
        mobile: null,
        userCategory: spec.userCategory,
        email: spec.email,
        createdAt: nowTs,
        updatedAt: nowTs,
      },
    });
  }

  // Include any additional users from dataset.users not in SEED_AUTH_USERS (safety)
  for (const u of dataset.users) {
    if (userMaskedRefMap.has(u.id)) continue;
    userMaskedRefMap.set(u.id, u.maskedRef);
    writes.push({
      collection: "users",
      id: u.id,
      data: {
        id: u.id,
        role: u.role,
        maskedRef: u.maskedRef,
        preferredLang: u.preferredLang,
        personaRef: u.personaRef,
        fullName: null,
        mobile: null,
        userCategory: null,
        email: null,
        createdAt: nowTs,
        updatedAt: nowTs,
      },
    });
  }

  for (const h of dataset.helpers) {
    writes.push({
      collection: "helpers",
      id: h.id,
      data: {
        id: h.id,
        displayLabel: h.displayLabel,
        centreCode: h.centreCode,
        active: h.active,
        createdAt: nowTs,
      },
    });
  }

  for (const c of consentsList) {
    writes.push({
      collection: "consents",
      id: c.id,
      data: {
        id: c.id,
        userId: c.userId,
        scopes: c.scopes,
        purpose: c.purpose,
        dataTypes: c.dataTypes,
        fiTypes: c.fiTypes,
        validFrom: toTimestamp(c.validFrom),
        validTo: toTimestamp(c.validTo),
        status: c.status,
        lang: c.lang,
        helperId: c.helperId ?? null,
        withdrawnAt: c.withdrawnAt ? toTimestamp(c.withdrawnAt) : null,
        createdAt: toTimestamp(c.createdAt),
      },
    });
  }

  for (const p of dataset.profiles) {
    writes.push({
      collection: "profiles",
      id: p.id,
      data: {
        id: p.id,
        userId: p.userId,
        consentId: p.consentId,
        personaRef: p.personaRef,
        score: p.score,
        band: p.band,
        reasons: p.reasons,
        subScores: p.subScores,
        dataSufficient: p.dataSufficient,
        sourcesUsed: p.sourcesUsed,
        degraded: p.degraded,
        synthetic: p.synthetic,
        expiresAt: toTimestamp(p.expiresAt),
        builtAt: toTimestamp(p.builtAt),
      },
    });
  }

  const caseUserMap = new Map<string, string>();
  for (const item of casesList) {
    caseUserMap.set(item.id, item.userId);
    const itemWithMasked = item as SeedCase & { maskedUserRef?: string };
    const maskedUserRef =
      itemWithMasked.maskedUserRef ??
      userMaskedRefMap.get(item.userId) ??
      maskActorRef(item.userId);

    writes.push({
      collection: "cases",
      id: item.id,
      data: {
        id: item.id,
        userId: item.userId,
        maskedUserRef,
        consentId: item.consentId,
        profileId: item.profileId,
        personaRef: item.personaRef,
        lang: item.lang,
        status: item.status,
        userQuery: item.userQuery,
        helperId: item.helperId,
        assistedMode: item.assistedMode,
        explanation: item.explanation,
        aiTier: item.aiTier,
        confidence: item.confidence,
        needsHuman: item.needsHuman,
        escalationReason: item.escalationReason,
        timeline: item.timeline,
        slaDueAt: toTimestamp(item.slaDueAt),
        slaBreached: item.slaBreached,
        createdAt: toTimestamp(item.createdAt),
        updatedAt: toTimestamp(item.updatedAt),
      },
    });
  }

  for (const r of dataset.referrals) {
    const referralWithUser = r as SeedReferral & { userId?: string };
    const userId = referralWithUser.userId ?? caseUserMap.get(r.caseId) ?? "";

    writes.push({
      collection: "referrals",
      id: r.id,
      data: {
        id: r.id,
        caseId: r.caseId,
        userId,
        lenderRef: r.lenderRef,
        externalRef: r.externalRef ?? null,
        status: r.status,
        officerId: r.officerId ?? null,
        reason: r.reason ?? null,
        decidedAt: r.decidedAt ? toTimestamp(r.decidedAt) : null,
        createdAt: toTimestamp(r.createdAt),
      },
    });
  }

  for (const oa of dataset.officerActions) {
    writes.push({
      collection: "officer_actions",
      id: oa.id,
      data: {
        id: oa.id,
        caseId: oa.caseId,
        referralId: oa.referralId ?? null,
        officerId: oa.officerId,
        decision: oa.decision,
        reason: oa.reason,
        createdAt: toTimestamp(oa.createdAt),
      },
    });
  }

  for (const a of auditLogsList) {
    writes.push({
      collection: "audit_log",
      id: a.id,
      data: {
        id: a.id,
        ts: toTimestamp(a.ts),
        actorType: a.actorType,
        actorRef: a.actorRef,
        actorRefLower: a.actorRef.toLowerCase(),
        role: a.role,
        action: a.action,
        caseId: a.caseId ?? null,
        modelTier: a.modelTier,
        confidence: a.confidence ?? null,
        inputHash: a.inputHash ?? null,
        outputSummary: a.outputSummary ?? null,
        metadata: a.metadata ?? {},
      },
    });
  }

  await writeDocsInBatches(db, writes);

  const result: SeedRunResult = {
    mode: emulator ? "firestore-emulator" : "firestore",
    reset,
    clearedDocs,
    auth: {
      deleted: deletedAuthCount,
      created: authSummary.created,
      updated: authSummary.updated,
    },
    counts: {
      users: Math.max(SEED_AUTH_USERS.length, userMaskedRefMap.size),
      helpers: dataset.helpers.length,
      consents: consentsList.length,
      profiles: dataset.profiles.length,
      cases: casesList.length,
      referrals: dataset.referrals.length,
      officerActions: dataset.officerActions.length,
      auditLogs: auditLogsList.length,
    },
  };

  return result;
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/seed.ts") ||
    process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/seed.js"));

if (isDirectExecution) {
  const args = new Set(process.argv.slice(2));
  const reset = args.has("--reset");

  runSeed({ reset })
    .then((res) => {
      console.log("[seed] Completed:", JSON.stringify(res, null, 2));
      printCredentialsTable();
      process.exit(0);
    })
    .catch((err) => {
      console.error("[seed] Failed:", err);
      process.exit(1);
    });
}
