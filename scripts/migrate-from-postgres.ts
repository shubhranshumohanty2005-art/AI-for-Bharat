import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Timestamp } from "firebase-admin/firestore";
import { maskActorRef } from "@/lib/audit/sanitize";
import { createTestSeedDataset } from "../tests/fixtures/emulator-seed";
import { loadEnvFiles, writeDocsInBatches, type PendingDocWrite } from "./seed";

type UnknownRow = Record<string, unknown>;

export interface PostgresDumpInput {
  users?: UnknownRow[];
  helpers?: UnknownRow[];
  consents?: UnknownRow[];
  profiles?: UnknownRow[];
  cases?: UnknownRow[];
  referrals?: UnknownRow[];
  officer_actions?: UnknownRow[];
  officerActions?: UnknownRow[];
  audit_log?: UnknownRow[];
  auditLogs?: UnknownRow[];
  idempotency_keys?: UnknownRow[];
  idempotencyKeys?: UnknownRow[];
  rate_limits?: UnknownRow[];
  rateLimits?: UnknownRow[];
}

export interface MigrationSummary {
  source: string;
  dryRun: boolean;
  mode: "dry-run" | "firestore" | "firestore-emulator";
  counts: {
    users: number;
    helpers: number;
    consents: number;
    profiles: number;
    cases: number;
    referrals: number;
    officer_actions: number;
    audit_log: number;
    idempotency_keys: number;
    rate_limits: number;
  };
  warnings: string[];
  sampleDocIds: Record<string, string[]>;
}

function getRawField(row: UnknownRow, camelKey: string, snakeKey: string): unknown {
  if (camelKey in row && row[camelKey] !== undefined) {
    return row[camelKey];
  }
  if (snakeKey in row && row[snakeKey] !== undefined) {
    return row[snakeKey];
  }
  return undefined;
}

function pickString(
  row: UnknownRow,
  camelKey: string,
  snakeKey: string,
  fallback = ""
): string {
  const val = getRawField(row, camelKey, snakeKey);
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return fallback;
}

function pickNullableString(
  row: UnknownRow,
  camelKey: string,
  snakeKey: string
): string | null {
  const val = getRawField(row, camelKey, snakeKey);
  if (val === null || val === undefined) return null;
  if (typeof val === "string") return val;
  return String(val);
}

function pickBoolean(
  row: UnknownRow,
  camelKey: string,
  snakeKey: string,
  fallback = false
): boolean {
  const val = getRawField(row, camelKey, snakeKey);
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  if (typeof val === "string") {
    const lower = val.trim().toLowerCase();
    if (lower === "true" || lower === "t" || lower === "1") return true;
    if (lower === "false" || lower === "f" || lower === "0") return false;
  }
  return fallback;
}

function pickNumber(row: UnknownRow, camelKey: string, snakeKey: string): number {
  const val = getRawField(row, camelKey, snakeKey);
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim().length > 0) {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function pickNullableNumber(
  row: UnknownRow,
  camelKey: string,
  snakeKey: string
): number | null {
  const val = getRawField(row, camelKey, snakeKey);
  if (val === null || val === undefined) return null;
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim().length > 0) {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function parseJsonValue<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

function toTimestamp(raw: unknown, fallbackDate?: Date): Timestamp {
  if (raw instanceof Timestamp) return raw;
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw new Error("Invalid Date instance in migration row");
    }
    return Timestamp.fromDate(raw);
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Timestamp.fromMillis(raw);
  }
  if (typeof raw === "string" && raw.trim().length > 0) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return Timestamp.fromDate(parsed);
    }
    throw new Error(`Invalid timestamp string: ${raw}`);
  }
  if (
    typeof raw === "object" &&
    raw !== null &&
    "_seconds" in raw &&
    typeof (raw as { _seconds: unknown })._seconds === "number"
  ) {
    const seconds = (raw as { _seconds: number })._seconds;
    const nanos =
      "_nanoseconds" in raw &&
      typeof (raw as { _nanoseconds: unknown })._nanoseconds === "number"
        ? (raw as { _nanoseconds: number })._nanoseconds
        : 0;
    return new Timestamp(seconds, nanos);
  }
  if (fallbackDate) {
    return Timestamp.fromDate(fallbackDate);
  }
  throw new Error(`Missing required timestamp value: ${String(raw)}`);
}

function toNullableTimestamp(raw: unknown): Timestamp | null {
  if (raw === null || raw === undefined || raw === "") return null;
  return toTimestamp(raw);
}

function hashIdempotencyKey(rawKey: string): string {
  // If already a 64-char hex SHA-256 hash, preserve as-is; otherwise hash so `/` never creates subcollections.
  if (/^[a-f0-9]{64}$/i.test(rawKey)) {
    return rawKey.toLowerCase();
  }
  return createHash("sha256").update(rawKey).digest("hex");
}

function sanitizeRateLimitKey(bucketKey: string): string {
  return bucketKey.replace(/[:/]/g, "_");
}

export function transformPostgresDumpToFirestoreWrites(
  dump: PostgresDumpInput,
  nowDate = new Date()
): {
  writes: PendingDocWrite[];
  counts: MigrationSummary["counts"];
  warnings: string[];
  sampleDocIds: Record<string, string[]>;
} {
  const warnings: string[] = [];
  const writes: PendingDocWrite[] = [];
  const sampleDocIds: Record<string, string[]> = {
    users: [],
    helpers: [],
    consents: [],
    profiles: [],
    cases: [],
    referrals: [],
    officer_actions: [],
    audit_log: [],
    idempotency_keys: [],
    rate_limits: [],
  };

  const recordWrite = (collection: keyof MigrationSummary["counts"], id: string, data: Record<string, unknown>) => {
    writes.push({ collection, id, data });
    const bucket = sampleDocIds[collection];
    if (bucket && bucket.length < 5) {
      bucket.push(id);
    }
  };

  const usersRows = dump.users ?? [];
  const helpersRows = dump.helpers ?? [];
  const consentsRows = dump.consents ?? [];
  const profilesRows = dump.profiles ?? [];
  const casesRows = dump.cases ?? [];
  const referralsRows = dump.referrals ?? [];
  const officerActionRows = dump.officer_actions ?? dump.officerActions ?? [];
  const auditLogRows = dump.audit_log ?? dump.auditLogs ?? [];
  const idempotencyRows = dump.idempotency_keys ?? dump.idempotencyKeys ?? [];
  const rateLimitRows = dump.rate_limits ?? dump.rateLimits ?? [];

  const userMaskedRefMap = new Map<string, string>();
  const caseUserMap = new Map<string, string>();

  for (const row of usersRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped user row missing id");
      continue;
    }
    const maskedRef = pickString(row, "maskedRef", "masked_ref", maskActorRef(id));
    userMaskedRefMap.set(id, maskedRef);

    recordWrite("users", id, {
      id,
      role: pickString(row, "role", "role", "user"),
      maskedRef,
      preferredLang: pickString(row, "preferredLang", "preferred_lang", "en"),
      personaRef: pickNullableString(row, "personaRef", "persona_ref"),
      fullName: pickNullableString(row, "fullName", "full_name"),
      mobile: pickNullableString(row, "mobile", "mobile"),
      userCategory: pickNullableString(row, "userCategory", "user_category"),
      email: pickNullableString(row, "email", "email"),
      createdAt: toTimestamp(getRawField(row, "createdAt", "created_at"), nowDate),
      updatedAt: toTimestamp(getRawField(row, "updatedAt", "updated_at"), nowDate),
    });
  }

  for (const row of helpersRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped helper row missing id");
      continue;
    }
    recordWrite("helpers", id, {
      id,
      displayLabel: pickString(row, "displayLabel", "display_label"),
      centreCode: pickString(row, "centreCode", "centre_code"),
      active: pickBoolean(row, "active", "active", true),
      createdAt: toTimestamp(getRawField(row, "createdAt", "created_at"), nowDate),
    });
  }

  for (const row of consentsRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped consent row missing id");
      continue;
    }
    recordWrite("consents", id, {
      id,
      userId: pickString(row, "userId", "user_id"),
      scopes: parseJsonValue<unknown[]>(getRawField(row, "scopes", "scopes"), []),
      purpose: pickString(row, "purpose", "purpose"),
      dataTypes: parseJsonValue<string[]>(getRawField(row, "dataTypes", "data_types"), []),
      fiTypes: parseJsonValue<string[]>(getRawField(row, "fiTypes", "fi_types"), []),
      validFrom: toTimestamp(getRawField(row, "validFrom", "valid_from"), nowDate),
      validTo: toTimestamp(getRawField(row, "validTo", "valid_to"), nowDate),
      status: pickString(row, "status", "status", "ACTIVE"),
      lang: pickString(row, "lang", "lang", "en"),
      helperId: pickNullableString(row, "helperId", "helper_id"),
      withdrawnAt: toNullableTimestamp(getRawField(row, "withdrawnAt", "withdrawn_at")),
      createdAt: toTimestamp(getRawField(row, "createdAt", "created_at"), nowDate),
    });
  }

  for (const row of profilesRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped profile row missing id");
      continue;
    }
    recordWrite("profiles", id, {
      id,
      userId: pickString(row, "userId", "user_id"),
      consentId: pickString(row, "consentId", "consent_id"),
      personaRef: pickString(row, "personaRef", "persona_ref"),
      score: pickNullableNumber(row, "score", "score"),
      band: pickNullableString(row, "band", "band"),
      reasons: parseJsonValue<unknown[]>(getRawField(row, "reasons", "reasons"), []),
      subScores: parseJsonValue<unknown[]>(getRawField(row, "subScores", "sub_scores"), []),
      dataSufficient: pickBoolean(row, "dataSufficient", "data_sufficient", false),
      sourcesUsed: parseJsonValue<string[]>(getRawField(row, "sourcesUsed", "sources_used"), []),
      degraded: pickBoolean(row, "degraded", "degraded", false),
      synthetic: pickBoolean(row, "synthetic", "synthetic", true),
      expiresAt: toTimestamp(getRawField(row, "expiresAt", "expires_at"), nowDate),
      builtAt: toTimestamp(getRawField(row, "builtAt", "built_at"), nowDate),
    });
  }

  for (const row of casesRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped case row missing id");
      continue;
    }
    const userId = pickString(row, "userId", "user_id");
    caseUserMap.set(id, userId);

    const maskedUserRef = pickString(
      row,
      "maskedUserRef",
      "masked_user_ref",
      userMaskedRefMap.get(userId) ?? maskActorRef(userId)
    );

    recordWrite("cases", id, {
      id,
      userId,
      maskedUserRef,
      consentId: pickNullableString(row, "consentId", "consent_id"),
      profileId: pickNullableString(row, "profileId", "profile_id"),
      personaRef: pickString(row, "personaRef", "persona_ref"),
      lang: pickString(row, "lang", "lang", "en"),
      status: pickString(row, "status", "status", "SUBMITTED"),
      userQuery: pickNullableString(row, "userQuery", "user_query"),
      helperId: pickNullableString(row, "helperId", "helper_id"),
      assistedMode: pickBoolean(row, "assistedMode", "assisted_mode", false),
      explanation: parseJsonValue<Record<string, unknown> | null>(
        getRawField(row, "explanation", "explanation"),
        null
      ),
      aiTier: pickString(row, "aiTier", "ai_tier", "none"),
      confidence: pickNullableNumber(row, "confidence", "confidence"),
      needsHuman: pickBoolean(row, "needsHuman", "needs_human", false),
      escalationReason: pickNullableString(row, "escalationReason", "escalation_reason"),
      timeline: parseJsonValue<unknown[]>(getRawField(row, "timeline", "timeline"), []),
      slaDueAt: toTimestamp(getRawField(row, "slaDueAt", "sla_due_at"), nowDate),
      slaBreached: pickBoolean(row, "slaBreached", "sla_breached", false),
      createdAt: toTimestamp(getRawField(row, "createdAt", "created_at"), nowDate),
      updatedAt: toTimestamp(getRawField(row, "updatedAt", "updated_at"), nowDate),
    });
  }

  for (const row of referralsRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped referral row missing id");
      continue;
    }
    const caseId = pickString(row, "caseId", "case_id");
    const explicitUserId = pickNullableString(row, "userId", "user_id");
    const userId = explicitUserId ?? caseUserMap.get(caseId) ?? "";
    if (!userId) {
      warnings.push(`Referral ${id} (caseId=${caseId}) could not resolve userId`);
    }

    recordWrite("referrals", id, {
      id,
      caseId,
      userId,
      lenderRef: pickString(row, "lenderRef", "lender_ref"),
      externalRef: pickNullableString(row, "externalRef", "external_ref"),
      status: pickString(row, "status", "status", "NEEDS_OFFICER"),
      officerId: pickNullableString(row, "officerId", "officer_id"),
      reason: pickNullableString(row, "reason", "reason"),
      decidedAt: toNullableTimestamp(getRawField(row, "decidedAt", "decided_at")),
      createdAt: toTimestamp(getRawField(row, "createdAt", "created_at"), nowDate),
    });
  }

  for (const row of officerActionRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped officer_action row missing id");
      continue;
    }
    recordWrite("officer_actions", id, {
      id,
      caseId: pickString(row, "caseId", "case_id"),
      referralId: pickNullableString(row, "referralId", "referral_id"),
      officerId: pickString(row, "officerId", "officer_id"),
      decision: pickString(row, "decision", "decision"),
      reason: pickString(row, "reason", "reason"),
      createdAt: toTimestamp(getRawField(row, "createdAt", "created_at"), nowDate),
    });
  }

  for (const row of auditLogRows) {
    const id = pickString(row, "id", "id");
    if (!id) {
      warnings.push("Skipped audit_log row missing id");
      continue;
    }
    const actorRef = pickString(row, "actorRef", "actor_ref", "anon_***");
    recordWrite("audit_log", id, {
      id,
      ts: toTimestamp(getRawField(row, "ts", "ts"), nowDate),
      actorType: pickString(row, "actorType", "actor_type", "system"),
      actorRef,
      actorRefLower: actorRef.toLowerCase(),
      role: pickString(row, "role", "role", "user"),
      action: pickString(row, "action", "action"),
      caseId: pickNullableString(row, "caseId", "case_id"),
      modelTier: pickString(row, "modelTier", "model_tier", "none"),
      confidence: pickNullableNumber(row, "confidence", "confidence"),
      inputHash: pickNullableString(row, "inputHash", "input_hash"),
      outputSummary: pickNullableString(row, "outputSummary", "output_summary"),
      metadata: parseJsonValue<Record<string, unknown>>(
        getRawField(row, "metadata", "metadata"),
        {}
      ),
    });
  }

  for (const row of idempotencyRows) {
    const key = pickString(row, "key", "key");
    if (!key) {
      warnings.push("Skipped idempotency_key row missing key");
      continue;
    }
    const docId = hashIdempotencyKey(key);
    recordWrite("idempotency_keys", docId, {
      key,
      route: pickString(row, "route", "route"),
      responseHash: pickString(row, "responseHash", "response_hash"),
      statusCode: pickNumber(row, "statusCode", "status_code"),
      responseBody: parseJsonValue<Record<string, unknown>>(
        getRawField(row, "responseBody", "response_body"),
        {}
      ),
      createdAt: toTimestamp(getRawField(row, "createdAt", "created_at"), nowDate),
    });
  }

  for (const row of rateLimitRows) {
    const bucketKey = pickString(row, "bucketKey", "bucket_key");
    if (!bucketKey) {
      warnings.push("Skipped rate_limit row missing bucketKey");
      continue;
    }
    const docId = sanitizeRateLimitKey(bucketKey);
    recordWrite("rate_limits", docId, {
      bucketKey,
      count: pickNumber(row, "count", "count"),
      windowStart: toTimestamp(getRawField(row, "windowStart", "window_start"), nowDate),
      updatedAt: toTimestamp(getRawField(row, "updatedAt", "updated_at"), nowDate),
    });
  }

  const countFor = (col: keyof MigrationSummary["counts"]) =>
    writes.filter((w) => w.collection === col).length;

  return {
    writes,
    counts: {
      users: countFor("users"),
      helpers: countFor("helpers"),
      consents: countFor("consents"),
      profiles: countFor("profiles"),
      cases: countFor("cases"),
      referrals: countFor("referrals"),
      officer_actions: countFor("officer_actions"),
      audit_log: countFor("audit_log"),
      idempotency_keys: countFor("idempotency_keys"),
      rate_limits: countFor("rate_limits"),
    },
    warnings,
    sampleDocIds,
  };
}

function parseCliArgs(argv: readonly string[]): { dryRun: boolean; inputPath: string | null } {
  let dryRun = false;
  let inputPath: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg) continue;
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--input") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error("Missing path after --input");
      }
      inputPath = next;
      i++;
    } else if (arg.startsWith("--input=")) {
      inputPath = arg.slice("--input=".length);
      if (!inputPath) {
        throw new Error("Empty path in --input=<path>");
      }
    }
  }

  return { dryRun, inputPath };
}

export async function runPostgresMigration(options: {
  dryRun?: boolean;
  inputPath?: string | null;
} = {}): Promise<MigrationSummary> {
  loadEnvFiles();

  const dryRun = Boolean(options.dryRun);
  let dump: PostgresDumpInput;
  let sourceLabel: string;

  if (options.inputPath) {
    const resolvedPath = resolve(process.cwd(), options.inputPath);
    if (!existsSync(resolvedPath)) {
      throw new Error(`Input dump file not found: ${resolvedPath}`);
    }
    const rawJson = readFileSync(resolvedPath, "utf8");
    dump = JSON.parse(rawJson) as PostgresDumpInput;
    sourceLabel = resolvedPath;
  } else {
    const dataset = createTestSeedDataset();
    dump = {
      users: dataset.users as unknown as UnknownRow[],
      helpers: dataset.helpers as unknown as UnknownRow[],
      consents: dataset.consents as unknown as UnknownRow[],
      profiles: dataset.profiles as unknown as UnknownRow[],
      cases: dataset.cases as unknown as UnknownRow[],
      referrals: dataset.referrals as unknown as UnknownRow[],
      officer_actions: dataset.officerActions as unknown as UnknownRow[],
      audit_log: dataset.auditLogs as unknown as UnknownRow[],
    };
    sourceLabel = "createTestSeedDataset()";
  }

  const transformed = transformPostgresDumpToFirestoreWrites(dump);

  if (dryRun) {
    return {
      source: sourceLabel,
      dryRun: true,
      mode: "dry-run",
      counts: transformed.counts,
      warnings: transformed.warnings,
      sampleDocIds: transformed.sampleDocIds,
    };
  }

  const { getAdminDb, isEmulatorMode } = await import("@/lib/firebase/admin");
  const db = getAdminDb();
  await writeDocsInBatches(db, transformed.writes);

  return {
    source: sourceLabel,
    dryRun: false,
    mode: isEmulatorMode() ? "firestore-emulator" : "firestore",
    counts: transformed.counts,
    warnings: transformed.warnings,
    sampleDocIds: transformed.sampleDocIds,
  };
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/migrate-from-postgres.ts") ||
    process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/migrate-from-postgres.js"));

if (isDirectExecution) {
  let cli: { dryRun: boolean; inputPath: string | null };
  try {
    cli = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error("[migrate-from-postgres] Argument error:", err);
    process.exit(1);
  }

  runPostgresMigration({ dryRun: cli.dryRun, inputPath: cli.inputPath })
    .then((summary) => {
      console.log("[migrate-from-postgres] Summary:", JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("[migrate-from-postgres] Failed:", err);
      process.exit(1);
    });
}
