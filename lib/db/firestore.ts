import { createHash } from "node:crypto";
import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import type {
  AiTier,
  AuditAction,
  AuditActorType,
  AuditEvent,
  CaseStatus,
  ConsentScope,
  ConsentStatus,
  Explanation,
  FactorSubScore,
  Lang,
  ProfileReason,
  Role,
  ScoreBand,
  TimelineEntry,
} from "@/lib/contracts";
import { maskActorRef } from "@/lib/audit/sanitize";
import type {
  SeedCase,
  SeedConsent,
  SeedHelper,
  SeedProfile,
  SeedReferral,
  SeedUser,
} from "@/lib/db/seed-data";

export const COLLECTIONS = {
  users: "users",
  helpers: "helpers",
  consents: "consents",
  profiles: "profiles",
  cases: "cases",
  referrals: "referrals",
  officerActions: "officer_actions",
  auditLog: "audit_log",
  idempotencyKeys: "idempotency_keys",
  rateLimits: "rate_limits",
} as const;

export const USER_PROJECTION_FIELDS = [
  "id",
  "role",
  "maskedRef",
  "preferredLang",
  "personaRef",
  "fullName",
  "mobile",
  "userCategory",
  "email",
  "authProvider",
  "providers",
  "emailVerified",
  "status",
  "createdAt",
  "updatedAt",
] as const;

export const ALL_COLLECTION_NAMES: readonly string[] = [
  COLLECTIONS.users,
  COLLECTIONS.helpers,
  COLLECTIONS.consents,
  COLLECTIONS.profiles,
  COLLECTIONS.cases,
  COLLECTIONS.referrals,
  COLLECTIONS.officerActions,
  COLLECTIONS.auditLog,
  COLLECTIONS.idempotencyKeys,
  COLLECTIONS.rateLimits,
];

export interface TimestampLike {
  toDate: () => Date;
  toMillis?: () => number;
}

export type TimestampInput = Timestamp | TimestampLike | Date | string;
export type TimestampValue = TimestampInput | null | undefined;

export function toTimestamp(value: TimestampInput): Timestamp {
  if (value instanceof Timestamp) {
    return value;
  }
  if (value instanceof Date) {
    return Timestamp.fromDate(value);
  }
  if (typeof value !== "string") {
    return Timestamp.fromDate(value.toDate());
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return Timestamp.now();
  }
  return Timestamp.fromDate(parsed);
}

export function timestampToIso(value: TimestampValue): string {
  if (!value) {
    return new Date().toISOString();
  }
  if (typeof value === "string") {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value.toDate === "function") {
    return value.toDate().toISOString();
  }
  return new Date().toISOString();
}

export function timestampToIsoNullable(value: TimestampValue): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return timestampToIso(value);
}

export function timestampToMillis(value: TimestampValue): number {
  if (!value) return 0;
  if (value instanceof Timestamp) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const ms = new Date(value).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof value.toMillis === "function") {
    return value.toMillis();
  }
  if (typeof value.toDate === "function") {
    return value.toDate().getTime();
  }
  return 0;
}

export function hashIdempotencyKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function sanitizeBucketKey(bucketKey: string): string {
  return bucketKey.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function docToSeedUser(id: string, data: DocumentData): SeedUser {
  const resolvedId = typeof data.id === "string" && data.id ? data.id : id;
  return {
    id: resolvedId,
    role: (data.role as Role | undefined) ?? "user",
    maskedRef:
      typeof data.maskedRef === "string" && data.maskedRef
        ? data.maskedRef
        : maskActorRef(resolvedId),
    preferredLang: (data.preferredLang as Lang | undefined) ?? "en",
    personaRef: (data.personaRef as string | null | undefined) ?? null,
    fullName: (data.fullName as string | null | undefined) ?? null,
    mobile: (data.mobile as string | null | undefined) ?? null,
    userCategory: (data.userCategory as string | null | undefined) ?? null,
    email: (data.email as string | null | undefined) ?? null,
    authProvider:
      typeof data.authProvider === "string" && data.authProvider
        ? data.authProvider
        : undefined,
    providers: Array.isArray(data.providers)
      ? data.providers.filter((v): v is string => typeof v === "string")
      : undefined,
    emailVerified:
      typeof data.emailVerified === "boolean" ? data.emailVerified : undefined,
    status: data.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
    createdAt: timestampToIso(data.createdAt as TimestampValue),
    updatedAt: timestampToIso(data.updatedAt as TimestampValue),
  };
}

export function docToSeedHelper(id: string, data: DocumentData): SeedHelper {
  return {
    id: typeof data.id === "string" && data.id ? data.id : id,
    displayLabel: String(data.displayLabel ?? ""),
    centreCode: String(data.centreCode ?? ""),
    active: Boolean(data.active ?? true),
    createdAt: timestampToIso(data.createdAt as TimestampValue),
  };
}

export function docToSeedConsent(id: string, data: DocumentData): SeedConsent {
  return {
    id: typeof data.id === "string" && data.id ? data.id : id,
    userId: String(data.userId ?? ""),
    scopes: Array.isArray(data.scopes) ? (data.scopes as ConsentScope[]) : [],
    purpose: String(data.purpose ?? ""),
    dataTypes: Array.isArray(data.dataTypes) ? (data.dataTypes as string[]) : [],
    fiTypes: Array.isArray(data.fiTypes) ? (data.fiTypes as string[]) : [],
    validFrom: timestampToIso(data.validFrom as TimestampValue),
    validTo: timestampToIso(data.validTo as TimestampValue),
    status: (data.status as ConsentStatus | undefined) ?? "ACTIVE",
    lang: (data.lang as Lang | undefined) ?? "en",
    helperId: (data.helperId as string | null | undefined) ?? null,
    withdrawnAt: timestampToIsoNullable(data.withdrawnAt as TimestampValue),
    createdAt: timestampToIso(data.createdAt as TimestampValue),
  };
}

export function docToSeedProfile(id: string, data: DocumentData): SeedProfile {
  return {
    id: typeof data.id === "string" && data.id ? data.id : id,
    userId: String(data.userId ?? ""),
    consentId: String(data.consentId ?? ""),
    personaRef: String(data.personaRef ?? ""),
    score: typeof data.score === "number" ? data.score : null,
    band: (data.band as ScoreBand | null | undefined) ?? null,
    reasons: Array.isArray(data.reasons) ? (data.reasons as ProfileReason[]) : [],
    subScores: Array.isArray(data.subScores)
      ? (data.subScores as FactorSubScore[])
      : [],
    dataSufficient: Boolean(data.dataSufficient),
    sourcesUsed: Array.isArray(data.sourcesUsed)
      ? (data.sourcesUsed as ConsentScope[])
      : [],
    degraded: Boolean(data.degraded),
    synthetic: true,
    expiresAt: timestampToIso(data.expiresAt as TimestampValue),
    builtAt: timestampToIso(data.builtAt as TimestampValue),
  };
}

export function docToSeedCase(id: string, data: DocumentData): SeedCase {
  const userId = String(data.userId ?? "");
  return {
    id: typeof data.id === "string" && data.id ? data.id : id,
    userId,
    maskedUserRef:
      typeof data.maskedUserRef === "string" && data.maskedUserRef
        ? data.maskedUserRef
        : maskActorRef(userId),
    consentId: (data.consentId as string | null | undefined) ?? null,
    profileId: (data.profileId as string | null | undefined) ?? null,
    personaRef: String(data.personaRef ?? ""),
    lang: (data.lang as Lang | undefined) ?? "en",
    status: (data.status as CaseStatus | undefined) ?? "SUBMITTED",
    userQuery: (data.userQuery as string | null | undefined) ?? null,
    helperId: (data.helperId as string | null | undefined) ?? null,
    assistedMode: Boolean(data.assistedMode),
    explanation: (data.explanation as Explanation | null | undefined) ?? null,
    aiTier: (data.aiTier as AiTier | "none" | undefined) ?? "none",
    confidence: typeof data.confidence === "number" ? data.confidence : null,
    needsHuman: Boolean(data.needsHuman),
    escalationReason:
      (data.escalationReason as string | null | undefined) ?? null,
    timeline: Array.isArray(data.timeline)
      ? (data.timeline as TimelineEntry[])
      : [],
    slaDueAt: timestampToIso(data.slaDueAt as TimestampValue),
    slaBreached: Boolean(data.slaBreached),
    createdAt: timestampToIso(data.createdAt as TimestampValue),
    updatedAt: timestampToIso(data.updatedAt as TimestampValue),
  };
}

export function docToSeedReferral(id: string, data: DocumentData): SeedReferral {
  return {
    id: typeof data.id === "string" && data.id ? data.id : id,
    caseId: String(data.caseId ?? ""),
    userId: typeof data.userId === "string" ? data.userId : undefined,
    lenderRef: String(data.lenderRef ?? ""),
    externalRef: (data.externalRef as string | null | undefined) ?? null,
    status: (data.status as CaseStatus | undefined) ?? "NEEDS_OFFICER",
    officerId: (data.officerId as string | null | undefined) ?? null,
    reason: (data.reason as string | null | undefined) ?? null,
    decidedAt: timestampToIsoNullable(data.decidedAt as TimestampValue),
    createdAt: timestampToIso(data.createdAt as TimestampValue),
  };
}

export function docToAuditEvent(id: string, data: DocumentData): AuditEvent {
  return {
    id: typeof data.id === "string" && data.id ? data.id : id,
    ts: timestampToIso(data.ts as TimestampValue),
    actorType: (data.actorType as AuditActorType | undefined) ?? "system",
    actorRef: String(data.actorRef ?? "anon_***"),
    role: (data.role as Role | undefined) ?? "user",
    action: data.action as AuditAction,
    caseId: (data.caseId as string | null | undefined) ?? null,
    modelTier: (data.modelTier as AiTier | "none" | undefined) ?? "none",
    confidence: typeof data.confidence === "number" ? data.confidence : null,
    inputHash: (data.inputHash as string | null | undefined) ?? null,
    outputSummary: (data.outputSummary as string | null | undefined) ?? null,
    metadata:
      data.metadata && typeof data.metadata === "object"
        ? (data.metadata as Record<string, unknown>)
        : {},
  };
}
