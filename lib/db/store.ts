import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import {
  auditLog,
  cases,
  consents,
  helpers,
  idempotencyKeys,
  officerActions,
  profiles,
  rateLimits,
  referrals,
  users,
} from "@/db/schema";
import type {
  AiTier,
  AuditAction,
  AuditActorType,
  AuditEvent,
  CaseStatus,
  CaseSummary,
  Consent,
  ConsentScope,
  Explanation,
  Lang,
  Referral,
  Role,
  TimelineEntry,
} from "@/lib/contracts";
import { maskActorRef, sanitizeMetadata } from "@/lib/audit/sanitize";
import { getDbClient, isDemoMode, isPostgresConfigured, pingPostgres } from "@/lib/db/client";
import {
  createSeedDataset,
  type SeedCase,
  type SeedConsent,
  type SeedDataset,
  type SeedHelper,
  type SeedOfficerAction,
  type SeedProfile,
  type SeedReferral,
  type SeedUser,
} from "@/lib/db/seed-data";

export type StoreMode = "postgres" | "memory-demo";

export interface IdempotencyRecord {
  key: string;
  route: string;
  responseHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
  createdAt: string;
}

interface MemoryStoreState extends SeedDataset {
  idempotency: Map<string, IdempotencyRecord>;
  rateBuckets: Map<string, number[]>;
}

declare global {
  // eslint-disable-next-line no-var
  var __creditsetuMemoryStore: MemoryStoreState | undefined;
}

const OPEN_CASE_STATUSES: readonly CaseStatus[] = [
  "SUBMITTED",
  "CONSENT_RECORDED",
  "PROFILE_BUILT",
  "EXPLAINED",
  "NEEDS_OFFICER",
  "INFO_REQUESTED",
];

const TERMINAL_CASE_STATUSES: readonly CaseStatus[] = ["APPROVED", "REJECTED", "WITHDRAWN"];

export function getStoreMode(): StoreMode {
  if (isPostgresConfigured()) {
    return "postgres";
  }
  if (isDemoMode() || process.env.NODE_ENV === "test") {
    return "memory-demo";
  }
  throw new Error(
    "Storage configuration missing: set DATABASE_URL or DEMO_MODE=true."
  );
}

function getMemoryStore(): MemoryStoreState {
  if (!globalThis.__creditsetuMemoryStore) {
    const seed = createSeedDataset();
    globalThis.__creditsetuMemoryStore = {
      ...seed,
      idempotency: new Map<string, IdempotencyRecord>(),
      rateBuckets: new Map<string, number[]>(),
    };
  }
  return globalThis.__creditsetuMemoryStore;
}

export function resetMemoryStore(): void {
  const seed = createSeedDataset();
  globalThis.__creditsetuMemoryStore = {
    ...seed,
    idempotency: new Map<string, IdempotencyRecord>(),
    rateBuckets: new Map<string, number[]>(),
  };
}

export async function checkStoreHealth(): Promise<{ ok: boolean; mode: StoreMode }> {
  const mode = getStoreMode();
  if (mode === "postgres") {
    const ok = await pingPostgres();
    return { ok, mode };
  }
  getMemoryStore();
  return { ok: true, mode };
}

function getOfficerSlaHours(): number {
  const raw = Number(process.env.OFFICER_SLA_HOURS ?? "24");
  return Number.isFinite(raw) && raw > 0 ? raw : 24;
}

function toIso(d: Date | string | null | undefined): string {
  if (!d) return new Date().toISOString();
  return d instanceof Date ? d.toISOString() : d;
}

function computeSlaBreached(
  status: CaseStatus,
  slaDueAt: string,
  persistedFlag: boolean
): boolean {
  if (persistedFlag) return true;
  if (TERMINAL_CASE_STATUSES.includes(status)) return false;
  return Date.now() > new Date(slaDueAt).getTime();
}

function buildCaseSummary(params: {
  c: SeedCase;
  maskedUserRef: string;
  profile: SeedProfile | null;
  referral: SeedReferral | null;
}): CaseSummary {
  const { c, maskedUserRef, profile, referral } = params;
  const slaBreached = computeSlaBreached(c.status, c.slaDueAt, c.slaBreached);
  return {
    id: c.id,
    userId: c.userId,
    maskedUserRef,
    consentId: c.consentId,
    personaRef: c.personaRef,
    lang: c.lang,
    status: c.status,
    userQuery: c.userQuery,
    helperId: c.helperId,
    assistedMode: c.assistedMode,
    profile: profile
      ? {
          id: profile.id,
          userId: profile.userId,
          personaRef: profile.personaRef,
          score: profile.score,
          band: profile.band,
          reasons: profile.reasons,
          subScores: profile.subScores,
          dataSufficient: profile.dataSufficient,
          sourcesUsed: profile.sourcesUsed,
          degraded: profile.degraded,
          builtAt: profile.builtAt,
          synthetic: true,
        }
      : null,
    explanation: c.explanation,
    referral: referral
      ? {
          id: referral.id,
          caseId: referral.caseId,
          lenderRef: referral.lenderRef,
          externalRef: referral.externalRef,
          status: referral.status,
          officerId: referral.officerId,
          reason: referral.reason,
          decidedAt: referral.decidedAt,
          createdAt: referral.createdAt,
        }
      : null,
    timeline: c.timeline,
    aiTier: c.aiTier,
    confidence: c.confidence,
    needsHuman: c.needsHuman,
    escalationReason: c.escalationReason,
    slaDueAt: c.slaDueAt,
    slaBreached,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export async function getUserById(userId: string): Promise<SeedUser | null> {
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    return store.users.find((u) => u.id === userId) ?? null;
  }
  const db = getDbClient();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    role: row.role,
    maskedRef: row.maskedRef,
    preferredLang: row.preferredLang,
    personaRef: row.personaRef,
  };
}

export async function ensureUser(user: SeedUser): Promise<SeedUser> {
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const existing = store.users.find((u) => u.id === user.id);
    if (existing) return existing;
    store.users.push(user);
    return user;
  }
  const db = getDbClient();
  await db
    .insert(users)
    .values({
      id: user.id,
      role: user.role,
      maskedRef: user.maskedRef,
      preferredLang: user.preferredLang,
      personaRef: user.personaRef,
    })
    .onConflictDoNothing({ target: users.id });
  const fetched = await getUserById(user.id);
  return fetched ?? user;
}

export async function getHelperById(helperId: string): Promise<SeedHelper | null> {
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    return store.helpers.find((h) => h.id === helperId) ?? null;
  }
  const db = getDbClient();
  const rows = await db.select().from(helpers).where(eq(helpers.id, helperId)).limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    displayLabel: row.displayLabel,
    centreCode: row.centreCode,
    active: row.active,
  };
}

export async function upsertHelper(helper: SeedHelper): Promise<SeedHelper> {
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const idx = store.helpers.findIndex((h) => h.id === helper.id);
    if (idx >= 0) {
      store.helpers[idx] = helper;
    } else {
      store.helpers.push(helper);
    }
    return helper;
  }
  const db = getDbClient();
  await db
    .insert(helpers)
    .values({
      id: helper.id,
      displayLabel: helper.displayLabel,
      centreCode: helper.centreCode,
      active: helper.active,
    })
    .onConflictDoUpdate({
      target: helpers.id,
      set: {
        displayLabel: helper.displayLabel,
        centreCode: helper.centreCode,
        active: helper.active,
      },
    });
  return helper;
}

export interface CreateConsentInput {
  userId: string;
  maskedUserRef: string;
  scopes: ConsentScope[];
  purpose: string;
  lang: Lang;
  validDays: number;
  helperId?: string | null;
  personaRef?: string;
  userQuery?: string | null;
  inputHash?: string;
}

export async function createConsentAndCase(
  input: CreateConsentInput
): Promise<{ consent: Consent; caseId: string }> {
  const now = new Date();
  const validTo = new Date(now.getTime() + input.validDays * 86400_000);
  const slaDueAt = new Date(now.getTime() + getOfficerSlaHours() * 3600_000);
  const nowIso = now.toISOString();
  const validToIso = validTo.toISOString();
  const slaDueIso = slaDueAt.toISOString();

  const dataTypes = input.scopes.map((s) => {
    switch (s) {
      case "upi_summary":
        return "MONTHLY_INFLOW_OUTFLOW";
      case "ledger":
        return "KHATA_SUMMARY";
      case "bill_payments":
        return "UTILITY_BILLS";
      case "assisted_help":
        return "CSC_ASSISTED_SESSION";
    }
  });
  const fiTypes = ["DEPOSIT", "UPI"];
  const personaRef = input.personaRef ?? "kirana-lakshmi";
  const timeline: TimelineEntry[] = [
    { status: "SUBMITTED", at: nowIso, note: "Case initiated" },
    { status: "CONSENT_RECORDED", at: nowIso, note: "Consent granted" },
  ];

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const consentId = randomUUID();
    const caseId = randomUUID();

    if (input.helperId && !store.helpers.some((h) => h.id === input.helperId)) {
      store.helpers.push({
        id: input.helperId,
        displayLabel: `CSC Helper ${input.helperId}`,
        centreCode: "CSC-DEMO",
        active: true,
      });
    }

    const consentRecord: SeedConsent = {
      id: consentId,
      userId: input.userId,
      scopes: input.scopes,
      purpose: input.purpose,
      dataTypes,
      fiTypes,
      validFrom: nowIso,
      validTo: validToIso,
      status: "ACTIVE",
      lang: input.lang,
      helperId: input.helperId ?? null,
      withdrawnAt: null,
      createdAt: nowIso,
    };

    const caseRecord: SeedCase = {
      id: caseId,
      userId: input.userId,
      consentId,
      profileId: null,
      personaRef,
      lang: input.lang,
      status: "CONSENT_RECORDED",
      userQuery: input.userQuery ?? null,
      helperId: input.helperId ?? null,
      assistedMode: Boolean(input.helperId || input.scopes.includes("assisted_help")),
      explanation: null,
      aiTier: "none",
      confidence: null,
      needsHuman: false,
      escalationReason: null,
      timeline,
      slaDueAt: slaDueIso,
      slaBreached: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.consents.push(consentRecord);
    store.cases.push(caseRecord);
    store.auditLogs.push({
      id: randomUUID(),
      ts: nowIso,
      actorType: "user",
      actorRef: maskActorRef(input.maskedUserRef || input.userId),
      role: "user",
      action: "CONSENT_GIVEN",
      caseId,
      modelTier: "none",
      confidence: null,
      inputHash: input.inputHash ?? null,
      outputSummary: `Consent granted for ${input.scopes.join(", ")}`,
      metadata: sanitizeMetadata({
        consentId,
        scopes: input.scopes,
        lang: input.lang,
        validDays: input.validDays,
      }),
    });

    return { consent: consentRecord, caseId };
  }

  const db = getDbClient();
  return db.transaction(async (tx) => {
    if (input.helperId) {
      await tx
        .insert(helpers)
        .values({
          id: input.helperId,
          displayLabel: `CSC Helper ${input.helperId}`,
          centreCode: "CSC-LIVE",
          active: true,
        })
        .onConflictDoNothing({ target: helpers.id });
    }

    const [insertedConsent] = await tx
      .insert(consents)
      .values({
        userId: input.userId,
        scopes: input.scopes,
        purpose: input.purpose,
        dataTypes,
        fiTypes,
        validFrom: now,
        validTo,
        status: "ACTIVE",
        lang: input.lang,
        helperId: input.helperId ?? null,
      })
      .returning();

    if (!insertedConsent) {
      throw new Error("Failed to insert consent");
    }

    const [insertedCase] = await tx
      .insert(cases)
      .values({
        userId: input.userId,
        consentId: insertedConsent.id,
        personaRef,
        lang: input.lang,
        status: "CONSENT_RECORDED",
        userQuery: input.userQuery ?? null,
        helperId: input.helperId ?? null,
        assistedMode: Boolean(input.helperId || input.scopes.includes("assisted_help")),
        aiTier: "none",
        needsHuman: false,
        timeline,
        slaDueAt,
        slaBreached: false,
      })
      .returning();

    if (!insertedCase) {
      throw new Error("Failed to insert case");
    }

    await tx.insert(auditLog).values({
      actorType: "user",
      actorRef: maskActorRef(input.maskedUserRef || input.userId),
      role: "user",
      action: "CONSENT_GIVEN",
      caseId: insertedCase.id,
      modelTier: "none",
      inputHash: input.inputHash ?? null,
      outputSummary: `Consent granted for ${input.scopes.join(", ")}`,
      metadata: sanitizeMetadata({
        consentId: insertedConsent.id,
        scopes: input.scopes,
        lang: input.lang,
        validDays: input.validDays,
      }),
    });

    const consentOut: Consent = {
      id: insertedConsent.id,
      userId: insertedConsent.userId,
      scopes: insertedConsent.scopes,
      purpose: insertedConsent.purpose,
      dataTypes: insertedConsent.dataTypes,
      fiTypes: insertedConsent.fiTypes,
      validFrom: toIso(insertedConsent.validFrom),
      validTo: toIso(insertedConsent.validTo),
      status: insertedConsent.status,
      lang: insertedConsent.lang,
      helperId: insertedConsent.helperId,
      createdAt: toIso(insertedConsent.createdAt),
      withdrawnAt: insertedConsent.withdrawnAt ? toIso(insertedConsent.withdrawnAt) : null,
    };

    return { consent: consentOut, caseId: insertedCase.id };
  });
}

export async function getConsentById(consentId: string): Promise<SeedConsent | null> {
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    return store.consents.find((c) => c.id === consentId) ?? null;
  }
  const db = getDbClient();
  const rows = await db.select().from(consents).where(eq(consents.id, consentId)).limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    userId: row.userId,
    scopes: row.scopes,
    purpose: row.purpose,
    dataTypes: row.dataTypes,
    fiTypes: row.fiTypes,
    validFrom: toIso(row.validFrom),
    validTo: toIso(row.validTo),
    status: row.status,
    lang: row.lang,
    helperId: row.helperId,
    withdrawnAt: row.withdrawnAt ? toIso(row.withdrawnAt) : null,
    createdAt: toIso(row.createdAt),
  };
}

export type WithdrawConsentResult =
  | { ok: false; code: "NOT_FOUND" | "FORBIDDEN" | "CONSENT_ALREADY_WITHDRAWN" }
  | {
      ok: true;
      withdrawn: true;
      consentId: string;
      closedCaseIds: string[];
      deletedProfilesCount: number;
    };

/**
 * P1 Atomic Consent Withdrawal:
 * In a single transaction, marks consent WITHDRAWN, deletes derived profiles,
 * closes dependent open cases (WITHDRAWN), and appends CONSENT_WITHDRAWN audit event.
 */
export async function withdrawConsentTransaction(input: {
  consentId: string;
  userId: string;
  maskedUserRef: string;
  caseId?: string;
  reason?: string;
}): Promise<WithdrawConsentResult> {
  const now = new Date();
  const nowIso = now.toISOString();

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const consent = store.consents.find((c) => c.id === input.consentId);
    if (!consent) {
      return { ok: false, code: "NOT_FOUND" };
    }
    if (consent.userId !== input.userId) {
      return { ok: false, code: "FORBIDDEN" };
    }
    if (consent.status === "WITHDRAWN") {
      return { ok: false, code: "CONSENT_ALREADY_WITHDRAWN" };
    }

    consent.status = "WITHDRAWN";
    consent.withdrawnAt = nowIso;

    // Delete derived profiles tied to this consent
    const removedProfileIds = new Set<string>();
    const remainingProfiles: SeedProfile[] = [];
    for (const p of store.profiles) {
      if (p.consentId === consent.id) {
        removedProfileIds.add(p.id);
      } else {
        remainingProfiles.push(p);
      }
    }
    store.profiles = remainingProfiles;

    // Close dependent open cases
    const closedCaseIds: string[] = [];
    for (const c of store.cases) {
      const matchesConsent = c.consentId === consent.id;
      const matchesExplicitCase = input.caseId ? c.id === input.caseId && c.userId === input.userId : false;
      if ((matchesConsent || matchesExplicitCase) && OPEN_CASE_STATUSES.includes(c.status)) {
        c.status = "WITHDRAWN";
        c.profileId = null;
        c.updatedAt = nowIso;
        c.timeline = [
          ...c.timeline,
          {
            status: "WITHDRAWN",
            at: nowIso,
            note: input.reason ?? "Consent withdrawn by user",
          },
        ];
        closedCaseIds.push(c.id);
      } else if (c.profileId && removedProfileIds.has(c.profileId)) {
        c.profileId = null;
      }
    }

    for (const r of store.referrals) {
      if (closedCaseIds.includes(r.caseId) && OPEN_CASE_STATUSES.includes(r.status)) {
        r.status = "WITHDRAWN";
      }
    }

    store.auditLogs.push({
      id: randomUUID(),
      ts: nowIso,
      actorType: "user",
      actorRef: maskActorRef(input.maskedUserRef || input.userId),
      role: "user",
      action: "CONSENT_WITHDRAWN",
      caseId: input.caseId ?? closedCaseIds[0] ?? null,
      modelTier: "none",
      confidence: null,
      inputHash: null,
      outputSummary: `Consent withdrawn; deleted ${removedProfileIds.size} profile(s), closed ${closedCaseIds.length} case(s)`,
      metadata: sanitizeMetadata({
        consentId: consent.id,
        closedCaseIds,
        deletedProfilesCount: removedProfileIds.size,
        reason: input.reason,
      }),
    });

    return {
      ok: true,
      withdrawn: true,
      consentId: consent.id,
      closedCaseIds,
      deletedProfilesCount: removedProfileIds.size,
    };
  }

  const db = getDbClient();
  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(consents)
      .where(eq(consents.id, input.consentId))
      .limit(1);
    const consent = existingRows[0];
    if (!consent) {
      return { ok: false, code: "NOT_FOUND" } as const;
    }
    if (consent.userId !== input.userId) {
      return { ok: false, code: "FORBIDDEN" } as const;
    }
    if (consent.status === "WITHDRAWN") {
      return { ok: false, code: "CONSENT_ALREADY_WITHDRAWN" } as const;
    }

    await tx
      .update(consents)
      .set({ status: "WITHDRAWN", withdrawnAt: now })
      .where(eq(consents.id, consent.id));

    const deletedProfiles = await tx
      .delete(profiles)
      .where(eq(profiles.consentId, consent.id))
      .returning({ id: profiles.id });

    const dependentCases = await tx
      .select()
      .from(cases)
      .where(
        and(
          eq(cases.userId, input.userId),
          eq(cases.consentId, consent.id),
          inArray(cases.status, [...OPEN_CASE_STATUSES])
        )
      );

    const closedCaseIds: string[] = [];
    for (const c of dependentCases) {
      const nextTimeline: TimelineEntry[] = [
        ...(c.timeline ?? []),
        {
          status: "WITHDRAWN",
          at: nowIso,
          note: input.reason ?? "Consent withdrawn by user",
        },
      ];
      await tx
        .update(cases)
        .set({
          status: "WITHDRAWN",
          profileId: null,
          updatedAt: now,
          timeline: nextTimeline,
        })
        .where(eq(cases.id, c.id));
      closedCaseIds.push(c.id);
    }

    if (closedCaseIds.length > 0) {
      await tx
        .update(referrals)
        .set({ status: "WITHDRAWN" })
        .where(
          and(
            inArray(referrals.caseId, closedCaseIds),
            inArray(referrals.status, [...OPEN_CASE_STATUSES])
          )
        );
    }

    await tx.insert(auditLog).values({
      actorType: "user",
      actorRef: maskActorRef(input.maskedUserRef || input.userId),
      role: "user",
      action: "CONSENT_WITHDRAWN",
      caseId: input.caseId ?? closedCaseIds[0] ?? null,
      modelTier: "none",
      outputSummary: `Consent withdrawn; deleted ${deletedProfiles.length} profile(s), closed ${closedCaseIds.length} case(s)`,
      metadata: sanitizeMetadata({
        consentId: consent.id,
        closedCaseIds,
        deletedProfilesCount: deletedProfiles.length,
        reason: input.reason,
      }),
    });

    return {
      ok: true,
      withdrawn: true,
      consentId: consent.id,
      closedCaseIds,
      deletedProfilesCount: deletedProfiles.length,
    } as const;
  });
}

function mapDbCase(row: typeof cases.$inferSelect): SeedCase {
  return {
    id: row.id,
    userId: row.userId,
    consentId: row.consentId,
    profileId: row.profileId,
    personaRef: row.personaRef,
    lang: row.lang,
    status: row.status,
    userQuery: row.userQuery,
    helperId: row.helperId,
    assistedMode: row.assistedMode,
    explanation: row.explanation,
    aiTier: row.aiTier,
    confidence: row.confidence,
    needsHuman: row.needsHuman,
    escalationReason: row.escalationReason,
    timeline: row.timeline ?? [],
    slaDueAt: toIso(row.slaDueAt),
    slaBreached: row.slaBreached,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

function mapDbProfile(row: typeof profiles.$inferSelect): SeedProfile {
  return {
    id: row.id,
    userId: row.userId,
    consentId: row.consentId,
    personaRef: row.personaRef,
    score: row.score,
    band: row.band,
    reasons: row.reasons,
    subScores: row.subScores,
    dataSufficient: row.dataSufficient,
    sourcesUsed: row.sourcesUsed,
    degraded: row.degraded,
    synthetic: true,
    expiresAt: toIso(row.expiresAt),
    builtAt: toIso(row.builtAt),
  };
}

function mapDbReferral(row: typeof referrals.$inferSelect): SeedReferral {
  return {
    id: row.id,
    caseId: row.caseId,
    lenderRef: row.lenderRef,
    externalRef: row.externalRef,
    status: row.status,
    officerId: row.officerId,
    reason: row.reason,
    decidedAt: row.decidedAt ? toIso(row.decidedAt) : null,
    createdAt: toIso(row.createdAt),
  };
}

export async function getCaseWithDetails(caseId: string): Promise<{
  summary: CaseSummary;
  consent: Consent | null;
} | null> {
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const c = store.cases.find((item) => item.id === caseId);
    if (!c) return null;
    const u = store.users.find((user) => user.id === c.userId);
    const profile = c.profileId ? store.profiles.find((p) => p.id === c.profileId) ?? null : null;
    const referral =
      [...store.referrals]
        .filter((r) => r.caseId === c.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
    const consent = c.consentId ? store.consents.find((con) => con.id === c.consentId) ?? null : null;
    return {
      summary: buildCaseSummary({
        c,
        maskedUserRef: u?.maskedRef ?? maskActorRef(c.userId),
        profile,
        referral,
      }),
      consent,
    };
  }

  const db = getDbClient();
  const caseRows = await db.select().from(cases).where(eq(cases.id, caseId)).limit(1);
  const cRow = caseRows[0];
  if (!cRow) return null;

  const [userRow] = await db.select().from(users).where(eq(users.id, cRow.userId)).limit(1);
  const profileRow = cRow.profileId
    ? (await db.select().from(profiles).where(eq(profiles.id, cRow.profileId)).limit(1))[0] ?? null
    : null;
  const [referralRow] = await db
    .select()
    .from(referrals)
    .where(eq(referrals.caseId, cRow.id))
    .orderBy(desc(referrals.createdAt))
    .limit(1);
  const consentRow = cRow.consentId
    ? (await db.select().from(consents).where(eq(consents.id, cRow.consentId)).limit(1))[0] ?? null
    : null;

  return {
    summary: buildCaseSummary({
      c: mapDbCase(cRow),
      maskedUserRef: userRow?.maskedRef ?? maskActorRef(cRow.userId),
      profile: profileRow ? mapDbProfile(profileRow) : null,
      referral: referralRow ? mapDbReferral(referralRow) : null,
    }),
    consent: consentRow
      ? {
          id: consentRow.id,
          userId: consentRow.userId,
          scopes: consentRow.scopes,
          purpose: consentRow.purpose,
          dataTypes: consentRow.dataTypes,
          fiTypes: consentRow.fiTypes,
          validFrom: toIso(consentRow.validFrom),
          validTo: toIso(consentRow.validTo),
          status: consentRow.status,
          lang: consentRow.lang,
          helperId: consentRow.helperId,
          createdAt: toIso(consentRow.createdAt),
          withdrawnAt: consentRow.withdrawnAt ? toIso(consentRow.withdrawnAt) : null,
        }
      : null,
  };
}

async function hydrateCaseSummaries(caseList: SeedCase[]): Promise<CaseSummary[]> {
  if (caseList.length === 0) return [];
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    return caseList.map((c) => {
      const u = store.users.find((user) => user.id === c.userId);
      const profile = c.profileId ? store.profiles.find((p) => p.id === c.profileId) ?? null : null;
      const referral =
        [...store.referrals]
          .filter((r) => r.caseId === c.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
      return buildCaseSummary({
        c,
        maskedUserRef: u?.maskedRef ?? maskActorRef(c.userId),
        profile,
        referral,
      });
    });
  }

  const db = getDbClient();
  const userIds = Array.from(new Set(caseList.map((c) => c.userId)));
  const profileIds = Array.from(
    new Set(caseList.map((c) => c.profileId).filter((id): id is string => Boolean(id)))
  );
  const caseIds = caseList.map((c) => c.id);

  const userRows = await db.select().from(users).where(inArray(users.id, userIds));
  const profileRows =
    profileIds.length > 0
      ? await db.select().from(profiles).where(inArray(profiles.id, profileIds))
      : [];
  const referralRows = await db
    .select()
    .from(referrals)
    .where(inArray(referrals.caseId, caseIds))
    .orderBy(desc(referrals.createdAt));

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const profileMap = new Map(profileRows.map((p) => [p.id, mapDbProfile(p)]));
  const referralMap = new Map<string, SeedReferral>();
  for (const r of referralRows) {
    if (!referralMap.has(r.caseId)) {
      referralMap.set(r.caseId, mapDbReferral(r));
    }
  }

  return caseList.map((c) =>
    buildCaseSummary({
      c,
      maskedUserRef: userMap.get(c.userId)?.maskedRef ?? maskActorRef(c.userId),
      profile: c.profileId ? profileMap.get(c.profileId) ?? null : null,
      referral: referralMap.get(c.id) ?? null,
    })
  );
}

export async function listCasesForUser(userId: string): Promise<CaseSummary[]> {
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const matching = store.cases
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return hydrateCaseSummaries(matching);
  }

  const db = getDbClient();
  const rows = await db
    .select()
    .from(cases)
    .where(eq(cases.userId, userId))
    .orderBy(desc(cases.createdAt));
  return hydrateCaseSummaries(rows.map(mapDbCase));
}

export type OfficerQueueFilter =
  | "all"
  | "needs_human"
  | "pending"
  | "approved"
  | "rejected"
  | "info_requested"
  | "sla_overdue";

export type OfficerQueueSort = "priority" | "age";

export async function listOfficerQueue(params: {
  filter: OfficerQueueFilter;
  sort: OfficerQueueSort;
}): Promise<{ cases: CaseSummary[]; counts: Record<string, number> }> {
  let allCases: SeedCase[];
  if (getStoreMode() === "memory-demo") {
    allCases = [...getMemoryStore().cases];
  } else {
    const db = getDbClient();
    const rows = await db.select().from(cases).orderBy(desc(cases.createdAt));
    allCases = rows.map(mapDbCase);
  }

  const hydrated = await hydrateCaseSummaries(allCases);

  const counts: Record<string, number> = {
    all: hydrated.length,
    needs_human: hydrated.filter((c) => c.needsHuman && c.status !== "WITHDRAWN").length,
    pending: hydrated.filter(
      (c) => c.status === "NEEDS_OFFICER" || c.status === "INFO_REQUESTED"
    ).length,
    approved: hydrated.filter((c) => c.status === "APPROVED").length,
    rejected: hydrated.filter((c) => c.status === "REJECTED").length,
    info_requested: hydrated.filter((c) => c.status === "INFO_REQUESTED").length,
    sla_overdue: hydrated.filter((c) => c.slaBreached && c.status !== "WITHDRAWN").length,
  };

  let filtered = hydrated;
  switch (params.filter) {
    case "needs_human":
      filtered = hydrated.filter((c) => c.needsHuman && c.status !== "WITHDRAWN");
      break;
    case "pending":
      filtered = hydrated.filter(
        (c) => c.status === "NEEDS_OFFICER" || c.status === "INFO_REQUESTED"
      );
      break;
    case "approved":
      filtered = hydrated.filter((c) => c.status === "APPROVED");
      break;
    case "rejected":
      filtered = hydrated.filter((c) => c.status === "REJECTED");
      break;
    case "info_requested":
      filtered = hydrated.filter((c) => c.status === "INFO_REQUESTED");
      break;
    case "sla_overdue":
      filtered = hydrated.filter((c) => c.slaBreached && c.status !== "WITHDRAWN");
      break;
    case "all":
    default:
      filtered = hydrated;
  }

  filtered.sort((a, b) => {
    if (params.sort === "age") {
      return a.createdAt.localeCompare(b.createdAt);
    }
    // Priority: SLA breached first, then NEEDS_OFFICER / needsHuman, then earliest slaDueAt
    if (a.slaBreached !== b.slaBreached) return a.slaBreached ? -1 : 1;
    const aNeeds = a.status === "NEEDS_OFFICER" || a.needsHuman;
    const bNeeds = b.status === "NEEDS_OFFICER" || b.needsHuman;
    if (aNeeds !== bNeeds) return aNeeds ? -1 : 1;
    return a.slaDueAt.localeCompare(b.slaDueAt);
  });

  return { cases: filtered, counts };
}

export async function saveProfileAndUpdateCase(input: {
  caseId: string;
  consentId: string;
  userId: string;
  profile: {
    personaRef: string;
    score: number | null;
    band: SeedProfile["band"];
    reasons: SeedProfile["reasons"];
    subScores: SeedProfile["subScores"];
    dataSufficient: boolean;
    sourcesUsed: ConsentScope[];
    degraded: boolean;
    builtAt: string;
  };
}): Promise<{ profileId: string; caseStatus: CaseStatus }> {
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + 30 * 86400_000);

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const profileId = randomUUID();
    const record: SeedProfile = {
      id: profileId,
      userId: input.userId,
      consentId: input.consentId,
      personaRef: input.profile.personaRef,
      score: input.profile.score,
      band: input.profile.band,
      reasons: input.profile.reasons,
      subScores: input.profile.subScores,
      dataSufficient: input.profile.dataSufficient,
      sourcesUsed: input.profile.sourcesUsed,
      degraded: input.profile.degraded,
      synthetic: true,
      expiresAt: expiresAt.toISOString(),
      builtAt: input.profile.builtAt,
    };
    store.profiles.push(record);

    const c = store.cases.find((item) => item.id === input.caseId);
    if (c) {
      c.profileId = profileId;
      c.personaRef = input.profile.personaRef;
      c.status = "PROFILE_BUILT";
      c.updatedAt = nowIso;
      c.timeline = [
        ...c.timeline,
        { status: "PROFILE_BUILT", at: nowIso, note: `Score ${input.profile.score ?? "N/A"} (${input.profile.band ?? "N/A"})` },
      ];
    }
    return { profileId, caseStatus: "PROFILE_BUILT" };
  }

  const db = getDbClient();
  return db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(profiles)
      .values({
        userId: input.userId,
        consentId: input.consentId,
        personaRef: input.profile.personaRef,
        score: input.profile.score,
        band: input.profile.band,
        reasons: input.profile.reasons,
        subScores: input.profile.subScores,
        dataSufficient: input.profile.dataSufficient,
        sourcesUsed: input.profile.sourcesUsed,
        degraded: input.profile.degraded,
        synthetic: true,
        expiresAt,
        builtAt: new Date(input.profile.builtAt),
      })
      .returning();

    if (!inserted) {
      throw new Error("Failed to insert profile");
    }

    const [cRow] = await tx.select().from(cases).where(eq(cases.id, input.caseId)).limit(1);
    const nextTimeline: TimelineEntry[] = [
      ...(cRow?.timeline ?? []),
      {
        status: "PROFILE_BUILT",
        at: nowIso,
        note: `Score ${input.profile.score ?? "N/A"} (${input.profile.band ?? "N/A"})`,
      },
    ];

    await tx
      .update(cases)
      .set({
        profileId: inserted.id,
        personaRef: input.profile.personaRef,
        status: "PROFILE_BUILT",
        updatedAt: now,
        timeline: nextTimeline,
      })
      .where(eq(cases.id, input.caseId));

    return { profileId: inserted.id, caseStatus: "PROFILE_BUILT" as CaseStatus };
  });
}

export async function saveExplanationAndUpdateCase(input: {
  caseId: string;
  explanation: Explanation;
  caseStatus: CaseStatus;
  escalated: boolean;
  escalationReason: string | null;
}): Promise<void> {
  const now = new Date();
  const nowIso = now.toISOString();
  const tier: AiTier | "none" = input.explanation.tier ?? "template";

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const c = store.cases.find((item) => item.id === input.caseId);
    if (!c) return;
    c.explanation = input.explanation;
    c.aiTier = tier;
    c.confidence = input.explanation.confidence;
    c.needsHuman = input.escalated;
    c.escalationReason = input.escalationReason;
    c.status = input.caseStatus;
    c.updatedAt = nowIso;
    c.timeline = [
      ...c.timeline,
      {
        status: input.caseStatus,
        at: nowIso,
        note: input.escalated ? input.escalationReason ?? "Escalated to officer" : "AI explanation generated",
      },
    ];
    return;
  }

  const db = getDbClient();
  const [cRow] = await db.select().from(cases).where(eq(cases.id, input.caseId)).limit(1);
  const nextTimeline: TimelineEntry[] = [
    ...(cRow?.timeline ?? []),
    {
      status: input.caseStatus,
      at: nowIso,
      note: input.escalated ? input.escalationReason ?? "Escalated to officer" : "AI explanation generated",
    },
  ];

  await db
    .update(cases)
    .set({
      explanation: input.explanation,
      aiTier: tier,
      confidence: input.explanation.confidence,
      needsHuman: input.escalated,
      escalationReason: input.escalationReason,
      status: input.caseStatus,
      updatedAt: now,
      timeline: nextTimeline,
    })
    .where(eq(cases.id, input.caseId));
}

export async function createReferralAndUpdateCase(input: {
  caseId: string;
  lenderRef: string;
}): Promise<{ referral: Referral; caseStatus: CaseStatus }> {
  const now = new Date();
  const nowIso = now.toISOString();
  const externalRef = `SYNTH-REF-${Math.floor(100000 + Math.random() * 900000)}`;

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const referral: SeedReferral = {
      id: randomUUID(),
      caseId: input.caseId,
      lenderRef: input.lenderRef,
      externalRef,
      status: "NEEDS_OFFICER",
      officerId: null,
      reason: null,
      decidedAt: null,
      createdAt: nowIso,
    };
    store.referrals.push(referral);

    const c = store.cases.find((item) => item.id === input.caseId);
    if (c) {
      c.status = "NEEDS_OFFICER";
      c.needsHuman = true;
      c.updatedAt = nowIso;
      c.timeline = [
        ...c.timeline,
        { status: "NEEDS_OFFICER", at: nowIso, note: `Referral created for ${input.lenderRef}` },
      ];
    }

    return { referral, caseStatus: "NEEDS_OFFICER" };
  }

  const db = getDbClient();
  return db.transaction(async (tx) => {
    const [insertedRef] = await tx
      .insert(referrals)
      .values({
        caseId: input.caseId,
        lenderRef: input.lenderRef,
        externalRef,
        status: "NEEDS_OFFICER",
      })
      .returning();

    if (!insertedRef) {
      throw new Error("Failed to insert referral");
    }

    const [cRow] = await tx.select().from(cases).where(eq(cases.id, input.caseId)).limit(1);
    const nextTimeline: TimelineEntry[] = [
      ...(cRow?.timeline ?? []),
      { status: "NEEDS_OFFICER", at: nowIso, note: `Referral created for ${input.lenderRef}` },
    ];

    await tx
      .update(cases)
      .set({
        status: "NEEDS_OFFICER",
        needsHuman: true,
        updatedAt: now,
        timeline: nextTimeline,
      })
      .where(eq(cases.id, input.caseId));

    return { referral: mapDbReferral(insertedRef), caseStatus: "NEEDS_OFFICER" as CaseStatus };
  });
}

export type OfficerDecisionType = "APPROVED" | "REJECTED" | "INFO_REQUESTED";

export type OfficerDecisionResult =
  | { ok: false; code: "NOT_FOUND" | "CONSENT_WITHDRAWN" }
  | {
      ok: true;
      caseId: string;
      status: CaseStatus;
      referral: Referral | null;
      decidedAt: string;
      slaBreached: boolean;
    };

export async function recordOfficerDecision(input: {
  caseId: string;
  officerId: string;
  maskedOfficerRef: string;
  decision: OfficerDecisionType;
  reason: string;
}): Promise<OfficerDecisionResult> {
  const now = new Date();
  const nowIso = now.toISOString();

  const decisionActionMap: Record<OfficerDecisionType, AuditAction> = {
    APPROVED: "OFFICER_APPROVED",
    REJECTED: "OFFICER_REJECTED",
    INFO_REQUESTED: "OFFICER_INFO_REQUESTED",
  };

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const c = store.cases.find((item) => item.id === input.caseId);
    if (!c) return { ok: false, code: "NOT_FOUND" };

    const consent = c.consentId ? store.consents.find((con) => con.id === c.consentId) : null;
    if (c.status === "WITHDRAWN" || consent?.status === "WITHDRAWN") {
      return { ok: false, code: "CONSENT_WITHDRAWN" };
    }

    const slaBreached = c.slaBreached || now.getTime() > new Date(c.slaDueAt).getTime();
    c.status = input.decision;
    c.slaBreached = slaBreached;
    c.updatedAt = nowIso;
    c.timeline = [
      ...c.timeline,
      { status: input.decision, at: nowIso, note: input.reason },
    ];

    const referral =
      [...store.referrals]
        .filter((r) => r.caseId === c.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;

    if (referral) {
      referral.status = input.decision;
      referral.officerId = input.officerId;
      referral.reason = input.reason;
      referral.decidedAt = nowIso;
    }

    const actionRow: SeedOfficerAction = {
      id: randomUUID(),
      caseId: c.id,
      referralId: referral?.id ?? null,
      officerId: input.officerId,
      decision: input.decision,
      reason: input.reason,
      createdAt: nowIso,
    };
    store.officerActions.push(actionRow);

    store.auditLogs.push({
      id: randomUUID(),
      ts: nowIso,
      actorType: "officer",
      actorRef: maskActorRef(input.maskedOfficerRef || input.officerId),
      role: "officer",
      action: decisionActionMap[input.decision],
      caseId: c.id,
      modelTier: "none",
      confidence: null,
      inputHash: null,
      outputSummary: `Officer recorded ${input.decision}`,
      metadata: sanitizeMetadata({
        decision: input.decision,
        referralId: referral?.id ?? null,
        slaBreached,
      }),
    });

    if (slaBreached) {
      store.auditLogs.push({
        id: randomUUID(),
        ts: nowIso,
        actorType: "system",
        actorRef: "sys_***00",
        role: "officer",
        action: "SLA_BREACH",
        caseId: c.id,
        modelTier: "none",
        confidence: null,
        inputHash: null,
        outputSummary: "Officer decision recorded past SLA due deadline",
        metadata: sanitizeMetadata({
          slaDueAt: c.slaDueAt,
          decidedAt: nowIso,
        }),
      });
    }

    return {
      ok: true,
      caseId: c.id,
      status: input.decision,
      referral,
      decidedAt: nowIso,
      slaBreached,
    };
  }

  const db = getDbClient();
  return db.transaction(async (tx) => {
    const [cRow] = await tx.select().from(cases).where(eq(cases.id, input.caseId)).limit(1);
    if (!cRow) return { ok: false, code: "NOT_FOUND" } as const;

    const consentRow = cRow.consentId
      ? (await tx.select().from(consents).where(eq(consents.id, cRow.consentId)).limit(1))[0] ?? null
      : null;

    if (cRow.status === "WITHDRAWN" || consentRow?.status === "WITHDRAWN") {
      return { ok: false, code: "CONSENT_WITHDRAWN" } as const;
    }

    const slaBreached = cRow.slaBreached || now.getTime() > new Date(cRow.slaDueAt).getTime();
    const nextTimeline: TimelineEntry[] = [
      ...(cRow.timeline ?? []),
      { status: input.decision, at: nowIso, note: input.reason },
    ];

    await tx
      .update(cases)
      .set({
        status: input.decision,
        slaBreached,
        updatedAt: now,
        timeline: nextTimeline,
      })
      .where(eq(cases.id, cRow.id));

    const [latestRef] = await tx
      .select()
      .from(referrals)
      .where(eq(referrals.caseId, cRow.id))
      .orderBy(desc(referrals.createdAt))
      .limit(1);

    let updatedRef: Referral | null = null;
    if (latestRef) {
      const [refOut] = await tx
        .update(referrals)
        .set({
          status: input.decision,
          officerId: input.officerId,
          reason: input.reason,
          decidedAt: now,
        })
        .where(eq(referrals.id, latestRef.id))
        .returning();
      if (refOut) {
        updatedRef = mapDbReferral(refOut);
      }
    }

    await tx.insert(officerActions).values({
      caseId: cRow.id,
      referralId: latestRef?.id ?? null,
      officerId: input.officerId,
      decision: input.decision,
      reason: input.reason,
    });

    await tx.insert(auditLog).values({
      actorType: "officer",
      actorRef: maskActorRef(input.maskedOfficerRef || input.officerId),
      role: "officer",
      action: decisionActionMap[input.decision],
      caseId: cRow.id,
      modelTier: "none",
      outputSummary: `Officer recorded ${input.decision}`,
      metadata: sanitizeMetadata({
        decision: input.decision,
        referralId: latestRef?.id ?? null,
        slaBreached,
      }),
    });

    if (slaBreached) {
      await tx.insert(auditLog).values({
        actorType: "system",
        actorRef: "sys_***00",
        role: "officer",
        action: "SLA_BREACH",
        caseId: cRow.id,
        modelTier: "none",
        outputSummary: "Officer decision recorded past SLA due deadline",
        metadata: sanitizeMetadata({
          slaDueAt: toIso(cRow.slaDueAt),
          decidedAt: nowIso,
        }),
      });
    }

    return {
      ok: true,
      caseId: cRow.id,
      status: input.decision,
      referral: updatedRef,
      decidedAt: nowIso,
      slaBreached,
    } as const;
  });
}

export async function setCaseAssistedMode(input: {
  caseId: string;
  userId: string;
  helperId: string;
  assistedMode: boolean;
}): Promise<"OK" | "NOT_FOUND" | "FORBIDDEN"> {
  const now = new Date();
  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const c = store.cases.find((item) => item.id === input.caseId);
    if (!c) return "NOT_FOUND";
    if (c.userId !== input.userId) return "FORBIDDEN";
    c.assistedMode = input.assistedMode;
    if (input.assistedMode) {
      c.helperId = input.helperId;
    }
    c.updatedAt = now.toISOString();
    return "OK";
  }

  const db = getDbClient();
  const [cRow] = await db.select().from(cases).where(eq(cases.id, input.caseId)).limit(1);
  if (!cRow) return "NOT_FOUND";
  if (cRow.userId !== input.userId) return "FORBIDDEN";
  await db
    .update(cases)
    .set({
      assistedMode: input.assistedMode,
      helperId: input.assistedMode ? input.helperId : cRow.helperId,
      updatedAt: now,
    })
    .where(eq(cases.id, input.caseId));
  return "OK";
}

export async function appendAuditEvent(input: {
  actorType: AuditActorType;
  actorRef: string;
  role: Role;
  action: AuditAction;
  caseId?: string | null;
  modelTier?: AiTier | "none";
  confidence?: number | null;
  inputHash?: string | null;
  outputSummary?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<AuditEvent> {
  const now = new Date();
  const event: AuditEvent = {
    id: randomUUID(),
    ts: now.toISOString(),
    actorType: input.actorType,
    actorRef: maskActorRef(input.actorRef),
    role: input.role,
    action: input.action,
    caseId: input.caseId ?? null,
    modelTier: input.modelTier ?? "none",
    confidence: input.confidence ?? null,
    inputHash: input.inputHash ?? null,
    outputSummary: input.outputSummary ?? null,
    metadata: sanitizeMetadata(input.metadata),
  };

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    store.auditLogs.push(event);
    return event;
  }

  const db = getDbClient();
  const [inserted] = await db
    .insert(auditLog)
    .values({
      actorType: event.actorType,
      actorRef: event.actorRef,
      role: event.role,
      action: event.action,
      caseId: event.caseId ?? null,
      modelTier: event.modelTier,
      confidence: event.confidence ?? null,
      inputHash: event.inputHash ?? null,
      outputSummary: event.outputSummary ?? null,
      metadata: event.metadata ?? {},
    })
    .returning();

  if (!inserted) return event;
  return {
    id: inserted.id,
    ts: toIso(inserted.ts),
    actorType: inserted.actorType,
    actorRef: inserted.actorRef,
    role: inserted.role,
    action: inserted.action,
    caseId: inserted.caseId,
    modelTier: inserted.modelTier,
    confidence: inserted.confidence,
    inputHash: inserted.inputHash,
    outputSummary: inserted.outputSummary,
    metadata: inserted.metadata,
  };
}

export interface AuditQueryFilters {
  actor?: string;
  action?: AuditAction;
  caseId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export async function queryAuditEventsFromStore(filters: AuditQueryFilters): Promise<{
  events: AuditEvent[];
  total: number;
  page: number;
  limit: number;
}> {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 25));

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    let list = [...store.auditLogs];
    if (filters.actor) {
      const q = filters.actor.toLowerCase();
      list = list.filter((e) => e.actorRef.toLowerCase().includes(q));
    }
    if (filters.action) {
      list = list.filter((e) => e.action === filters.action);
    }
    if (filters.caseId) {
      list = list.filter((e) => e.caseId === filters.caseId);
    }
    if (filters.from) {
      const fromMs = new Date(filters.from).getTime();
      if (!Number.isNaN(fromMs)) {
        list = list.filter((e) => new Date(e.ts).getTime() >= fromMs);
      }
    }
    if (filters.to) {
      const toMs = new Date(filters.to).getTime();
      if (!Number.isNaN(toMs)) {
        list = list.filter((e) => new Date(e.ts).getTime() <= toMs);
      }
    }
    list.sort((a, b) => b.ts.localeCompare(a.ts));
    const total = list.length;
    const start = (page - 1) * limit;
    return {
      events: list.slice(start, start + limit),
      total,
      page,
      limit,
    };
  }

  const db = getDbClient();
  const conditions = [];
  if (filters.actor) {
    conditions.push(sql`${auditLog.actorRef} ILIKE ${"%" + filters.actor + "%"}`);
  }
  if (filters.action) {
    conditions.push(eq(auditLog.action, filters.action));
  }
  if (filters.caseId) {
    conditions.push(eq(auditLog.caseId, filters.caseId));
  }
  if (filters.from) {
    const d = new Date(filters.from);
    if (!Number.isNaN(d.getTime())) {
      conditions.push(gte(auditLog.ts, d));
    }
  }
  if (filters.to) {
    const d = new Date(filters.to);
    if (!Number.isNaN(d.getTime())) {
      conditions.push(lte(auditLog.ts, d));
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(auditLog)
    .where(whereClause);
  const total = countRows[0]?.count ?? 0;

  const rows = await db
    .select()
    .from(auditLog)
    .where(whereClause)
    .orderBy(desc(auditLog.ts))
    .limit(limit)
    .offset((page - 1) * limit);

  return {
    events: rows.map((r) => ({
      id: r.id,
      ts: toIso(r.ts),
      actorType: r.actorType,
      actorRef: r.actorRef,
      role: r.role,
      action: r.action,
      caseId: r.caseId,
      modelTier: r.modelTier,
      confidence: r.confidence,
      inputHash: r.inputHash,
      outputSummary: r.outputSummary,
      metadata: r.metadata,
    })),
    total,
    page,
    limit,
  };
}

export async function getIdempotencyRecord(key: string): Promise<IdempotencyRecord | null> {
  if (getStoreMode() === "memory-demo") {
    return getMemoryStore().idempotency.get(key) ?? null;
  }
  const db = getDbClient();
  const [row] = await db
    .select()
    .from(idempotencyKeys)
    .where(eq(idempotencyKeys.key, key))
    .limit(1);
  if (!row) return null;
  return {
    key: row.key,
    route: row.route,
    responseHash: row.responseHash,
    statusCode: row.statusCode,
    responseBody: row.responseBody,
    createdAt: toIso(row.createdAt),
  };
}

export async function saveIdempotencyRecord(record: {
  key: string;
  route: string;
  responseHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
}): Promise<void> {
  if (getStoreMode() === "memory-demo") {
    getMemoryStore().idempotency.set(record.key, {
      ...record,
      createdAt: new Date().toISOString(),
    });
    return;
  }
  const db = getDbClient();
  await db
    .insert(idempotencyKeys)
    .values({
      key: record.key,
      route: record.route,
      responseHash: record.responseHash,
      statusCode: record.statusCode,
      responseBody: record.responseBody,
    })
    .onConflictDoNothing({ target: idempotencyKeys.key });
}

export async function consumeRateLimitBucket(
  bucketKey: string,
  limitPerMin: number
): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number }> {
  const nowMs = Date.now();
  const windowMs = 60_000;

  if (getStoreMode() === "memory-demo") {
    const store = getMemoryStore();
    const existing = store.rateBuckets.get(bucketKey) ?? [];
    const active = existing.filter((ts) => nowMs - ts < windowMs);
    if (active.length >= limitPerMin) {
      const oldest = active[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      store.rateBuckets.set(bucketKey, active);
      return { allowed: false, remaining: 0, retryAfterSec };
    }
    active.push(nowMs);
    store.rateBuckets.set(bucketKey, active);
    return {
      allowed: true,
      remaining: Math.max(0, limitPerMin - active.length),
      retryAfterSec: 0,
    };
  }

  const db = getDbClient();
  const now = new Date(nowMs);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(rateLimits)
      .where(eq(rateLimits.bucketKey, bucketKey))
      .limit(1);

    if (!row || nowMs - row.windowStart.getTime() >= windowMs) {
      await tx
        .insert(rateLimits)
        .values({
          bucketKey,
          count: 1,
          windowStart: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: rateLimits.bucketKey,
          set: { count: 1, windowStart: now, updatedAt: now },
        });
      return {
        allowed: true,
        remaining: Math.max(0, limitPerMin - 1),
        retryAfterSec: 0,
      };
    }

    if (row.count >= limitPerMin) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((row.windowStart.getTime() + windowMs - nowMs) / 1000)
      );
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    const nextCount = row.count + 1;
    await tx
      .update(rateLimits)
      .set({ count: nextCount, updatedAt: now })
      .where(eq(rateLimits.bucketKey, bucketKey));
    return {
      allowed: true,
      remaining: Math.max(0, limitPerMin - nextCount),
      retryAfterSec: 0,
    };
  });
}
