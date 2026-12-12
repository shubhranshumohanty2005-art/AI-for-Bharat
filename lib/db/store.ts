import { randomUUID } from "node:crypto";
import {
  FieldValue,
  Timestamp,
  getFirestore,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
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
  FactorSubScore,
  Lang,
  ProfileReason,
  Referral,
  Role,
  ScoreBand,
  TimelineEntry,
} from "@/lib/contracts";
import { maskActorRef, sanitizeMetadata } from "@/lib/audit/sanitize";
import { cache, cacheKey, incrementRateLimitCounter } from "@/lib/cache";
import {
  getAdminDb,
  isEmulatorMode,
  registerAdminFirestoreGetter,
} from "@/lib/firebase/admin";

registerAdminFirestoreGetter(getFirestore);
import {
  ALL_COLLECTION_NAMES,
  COLLECTIONS,
  USER_PROJECTION_FIELDS,
  chunkArray,
  docToAuditEvent,
  docToSeedCase,
  docToSeedConsent,
  docToSeedHelper,
  docToSeedProfile,
  docToSeedReferral,
  docToSeedUser,
  hashIdempotencyKey,
  sanitizeBucketKey,
  timestampToIso,
  timestampToMillis,
  toTimestamp,
  type TimestampValue,
} from "@/lib/db/firestore";
import type {
  SeedCase,
  SeedConsent,
  SeedHelper,
  SeedProfile,
  SeedReferral,
  SeedUser,
} from "@/lib/db/seed-data";

export type StoreMode = "firestore" | "firestore-emulator";

export class StoreStateError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly messageKey: string;

  constructor(status: number, code: string, messageKey: string) {
    super(code);
    this.status = status;
    this.code = code;
    this.messageKey = messageKey;
  }
}

export interface IdempotencyRecord {
  key: string;
  route: string;
  responseHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
  createdAt: string;
}

const OPEN_CASE_STATUSES: readonly CaseStatus[] = [
  "SUBMITTED",
  "CONSENT_RECORDED",
  "PROFILE_BUILT",
  "EXPLAINED",
  "NEEDS_OFFICER",
  "INFO_REQUESTED",
];

const TERMINAL_CASE_STATUSES: readonly CaseStatus[] = [
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
];

export function getStoreMode(): StoreMode {
  return isEmulatorMode() ? "firestore-emulator" : "firestore";
}

export function resetMemoryStore(): void {
  void cache.clearAll();
}

export async function checkStoreHealth(): Promise<{
  ok: boolean;
  mode: StoreMode;
}> {
  const mode = getStoreMode();
  try {
    await getAdminDb().collection(COLLECTIONS.helpers).select().limit(1).get();
    return { ok: true, mode };
  } catch {
    return { ok: false, mode };
  }
}

export async function clearFirestoreCollections(
  collectionNames: readonly string[] = ALL_COLLECTION_NAMES
): Promise<void> {
  const db = getAdminDb();
  for (const name of collectionNames) {
    const colRef = db.collection(name);
    while (true) {
      const snap = await colRef.limit(400).get();
      if (snap.empty) {
        break;
      }
      const batch = db.batch();
      for (const doc of snap.docs) {
        batch.delete(doc.ref);
      }
      await batch.commit();
    }
  }
}

function getOfficerSlaHours(): number {
  const raw = Number(process.env.OFFICER_SLA_HOURS ?? "24");
  return Number.isFinite(raw) && raw > 0 ? raw : 24;
}

function deriveDataTypes(scopes: readonly ConsentScope[]): string[] {
  return scopes.map((s) => {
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
    maskedUserRef: c.maskedUserRef ?? maskedUserRef,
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

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function getUserById(userId: string): Promise<SeedUser | null> {
  return cache.wrap(
    cacheKey("user", `${userId}:profile`),
    30,
    async () => {
      const db = getAdminDb();
      const snap = await db.collection(COLLECTIONS.users).doc(userId).get();
      const data = snap.data();
      if (!snap.exists || !data) return null;
      return docToSeedUser(snap.id, data);
    },
    { tags: [`user:${userId}`] }
  );
}

function mergeProviderArrays(
  existing: unknown,
  incoming: readonly string[] | undefined
): string[] {
  const out: string[] = Array.isArray(existing)
    ? existing.filter((v): v is string => typeof v === "string" && v.length > 0)
    : [];
  if (incoming) {
    for (const p of incoming) {
      if (p && !out.includes(p)) {
        out.push(p);
      }
    }
  }
  return out;
}

export async function ensureUser(
  user: Partial<SeedUser> & { id: string; role: Role; maskedRef: string }
): Promise<SeedUser> {
  const db = getAdminDb();
  const userRef = db.collection(COLLECTIONS.users).doc(user.id);
  let mutated = false;

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const existingData = snap.data();
    if (snap.exists && existingData) {
      const mergedProviders = mergeProviderArrays(
        existingData.providers,
        user.providers
      );
      const existingProviders = Array.isArray(existingData.providers)
        ? existingData.providers
        : [];
      const providersChanged =
        mergedProviders.length > existingProviders.length;
      const shouldSetAuthProvider =
        typeof user.authProvider === "string" &&
        user.authProvider.length > 0 &&
        !existingData.authProvider;
      const shouldVerifyEmail =
        user.emailVerified === true && existingData.emailVerified !== true;

      if (providersChanged || shouldSetAuthProvider || shouldVerifyEmail) {
        const updates: Record<string, unknown> = {
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (providersChanged) updates.providers = mergedProviders;
        if (shouldSetAuthProvider) updates.authProvider = user.authProvider;
        if (shouldVerifyEmail) updates.emailVerified = true;
        tx.update(userRef, updates);
        mutated = true;
        return docToSeedUser(snap.id, {
          ...existingData,
          ...updates,
          updatedAt: Timestamp.fromDate(new Date()),
        });
      }
      return docToSeedUser(snap.id, existingData);
    }

    const nowTs = Timestamp.fromDate(new Date());
    const providers = mergeProviderArrays([], user.providers);
    const docData = {
      id: user.id,
      role: user.role,
      maskedRef: user.maskedRef,
      preferredLang: user.preferredLang ?? ("en" as Lang),
      personaRef: user.personaRef ?? null,
      fullName: user.fullName ?? null,
      mobile: user.mobile ?? null,
      userCategory: user.userCategory ?? null,
      email: user.email ?? null,
      ...(user.authProvider ? { authProvider: user.authProvider } : {}),
      ...(providers.length > 0 ? { providers } : {}),
      ...(user.emailVerified !== undefined
        ? { emailVerified: user.emailVerified }
        : {}),
      status: user.status ?? "ACTIVE",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    tx.set(userRef, docData);
    mutated = true;
    return docToSeedUser(user.id, {
      ...docData,
      createdAt: nowTs,
      updatedAt: nowTs,
    });
  });

  if (mutated) {
    await Promise.all([
      cache.invalidateTag(`user:${user.id}`),
      cache.invalidateTag("admin-overview"),
    ]);
  }
  return result;
}

export interface EnsureProfileFromPostInput {
  userId: string;
  maskedRef: string;
  email: string | null;
  tokenName?: string | null;
  authProvider?: string | null;
  signInProvider?: string | null;
  emailVerified?: boolean;
  fullName?: string | null;
  mobile?: string | null;
  preferredLang?: Lang;
  userCategory?: string | null;
  personaRef?: string | null;
}

/**
 * Idempotent POST /api/auth/profile persistence:
 * - New docs force `role: "user"`, set `serverTimestamp()`, and use verified token identity.
 * - Existing docs return intact without failing or overwriting already-set profile values/role.
 */
export async function ensureProfileFromPost(
  input: EnsureProfileFromPostInput
): Promise<SeedUser> {
  const db = getAdminDb();
  const userRef = db.collection(COLLECTIONS.users).doc(input.userId);
  const incomingProviders = input.signInProvider ? [input.signInProvider] : [];
  let mutated = false;

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const nowTs = Timestamp.fromDate(new Date());
    const existingData = snap.data();

    if (snap.exists && existingData) {
      const mergedProviders = mergeProviderArrays(
        existingData.providers,
        incomingProviders
      );
      const existingProviders = Array.isArray(existingData.providers)
        ? existingData.providers
        : [];
      const updates: Record<string, unknown> = {};

      if (mergedProviders.length > existingProviders.length) {
        updates.providers = mergedProviders;
      }
      if (input.authProvider && !existingData.authProvider) {
        updates.authProvider = input.authProvider;
      }
      if (input.emailVerified === true && existingData.emailVerified !== true) {
        updates.emailVerified = true;
      }
      if (!existingData.email && input.email) {
        updates.email = input.email;
      }
      // Fill missing onboarding fields only if currently null/unset on skeleton docs
      const candidateFullName = input.fullName ?? input.tokenName ?? null;
      if (
        (existingData.fullName === null || existingData.fullName === undefined) &&
        candidateFullName
      ) {
        updates.fullName = candidateFullName;
      }
      if (
        (existingData.mobile === null || existingData.mobile === undefined) &&
        input.mobile
      ) {
        updates.mobile = input.mobile;
      }
      if (
        (existingData.userCategory === null ||
          existingData.userCategory === undefined) &&
        input.userCategory
      ) {
        updates.userCategory = input.userCategory;
      }
      if (
        (existingData.personaRef === null ||
          existingData.personaRef === undefined) &&
        input.personaRef
      ) {
        updates.personaRef = input.personaRef;
      }
      if (
        (existingData.preferredLang === null ||
          existingData.preferredLang === undefined) &&
        input.preferredLang
      ) {
        updates.preferredLang = input.preferredLang;
      }

      if (Object.keys(updates).length > 0) {
        updates.updatedAt = FieldValue.serverTimestamp();
        tx.update(userRef, updates);
        mutated = true;
        return docToSeedUser(snap.id, {
          ...existingData,
          ...updates,
          updatedAt: nowTs,
        });
      }

      return docToSeedUser(snap.id, existingData);
    }

    const docData = {
      id: input.userId,
      role: "user" as Role,
      maskedRef: input.maskedRef,
      preferredLang: input.preferredLang ?? ("en" as Lang),
      personaRef: input.personaRef ?? null,
      fullName: input.fullName ?? input.tokenName ?? null,
      mobile: input.mobile ?? null,
      userCategory: input.userCategory ?? null,
      email: input.email ?? null,
      authProvider: input.authProvider ?? "password",
      providers: mergedProviderFallback(incomingProviders),
      emailVerified: input.emailVerified ?? false,
      status: "ACTIVE" as const,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    tx.set(userRef, docData);
    mutated = true;
    return docToSeedUser(input.userId, {
      ...docData,
      createdAt: nowTs,
      updatedAt: nowTs,
    });
  });

  if (mutated) {
    await Promise.all([
      cache.invalidateTag(`user:${input.userId}`),
      cache.invalidateTag("admin-overview"),
    ]);
  }
  return result;
}

function mergedProviderFallback(providers: readonly string[]): string[] {
  return Array.from(new Set(providers.filter(Boolean)));
}

export type UpdateUserProfilePatch = Partial<
  Pick<
    SeedUser,
    | "fullName"
    | "mobile"
    | "preferredLang"
    | "personaRef"
    | "userCategory"
    | "email"
    | "role"
    | "status"
    | "authProvider"
    | "providers"
    | "emailVerified"
  >
>;

export async function updateUserProfile(
  userId: string,
  patch: UpdateUserProfilePatch
): Promise<SeedUser> {
  const db = getAdminDb();
  const userRef = db.collection(COLLECTIONS.users).doc(userId);

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const nowTs = Timestamp.fromDate(new Date());
    const existingData = snap.data();

    if (snap.exists && existingData) {
      const updates: Record<string, unknown> = {
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (patch.fullName !== undefined) updates.fullName = patch.fullName;
      if (patch.mobile !== undefined) updates.mobile = patch.mobile;
      if (patch.preferredLang !== undefined) {
        updates.preferredLang = patch.preferredLang;
      }
      if (patch.personaRef !== undefined) updates.personaRef = patch.personaRef;
      if (patch.userCategory !== undefined) {
        updates.userCategory = patch.userCategory;
      }
      if (patch.email !== undefined) updates.email = patch.email;
      if (patch.role !== undefined) updates.role = patch.role;
      if (patch.status !== undefined) updates.status = patch.status;
      if (patch.authProvider !== undefined) {
        updates.authProvider = patch.authProvider;
      }
      if (patch.providers !== undefined) {
        updates.providers = mergeProviderArrays(
          existingData.providers,
          patch.providers
        );
      }
      if (patch.emailVerified !== undefined) {
        updates.emailVerified = patch.emailVerified;
      }

      tx.update(userRef, updates);
      return docToSeedUser(snap.id, {
        ...existingData,
        ...updates,
        updatedAt: nowTs,
      });
    }

    const createdData = {
      id: userId,
      role: patch.role ?? ("user" as Role),
      maskedRef: maskActorRef(userId),
      preferredLang: patch.preferredLang ?? ("en" as Lang),
      personaRef: patch.personaRef ?? null,
      fullName: patch.fullName ?? null,
      mobile: patch.mobile ?? null,
      userCategory: patch.userCategory ?? null,
      email: patch.email ?? null,
      ...(patch.authProvider ? { authProvider: patch.authProvider } : {}),
      ...(patch.providers ? { providers: mergeProviderArrays([], patch.providers) } : {}),
      ...(patch.emailVerified !== undefined
        ? { emailVerified: patch.emailVerified }
        : {}),
      status: patch.status ?? "ACTIVE",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    tx.set(userRef, createdData);
    return docToSeedUser(userId, {
      ...createdData,
      createdAt: nowTs,
      updatedAt: nowTs,
    });
  });

  await Promise.all([
    cache.invalidateTag(`user:${userId}`),
    cache.invalidateTag("admin-overview"),
  ]);
  return result;
}

export async function listAllUsers(): Promise<SeedUser[]> {
  return cache.wrap(
    cacheKey("admin", "users"),
    30,
    async () => {
      const db = getAdminDb();
      const snap = await db
        .collection(COLLECTIONS.users)
        .select(...USER_PROJECTION_FIELDS)
        .orderBy("createdAt", "desc")
        .limit(500)
        .get();
      return snap.docs.map((doc) => docToSeedUser(doc.id, doc.data()));
    },
    { tags: ["admin-overview"] }
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export async function getHelperById(
  helperId: string
): Promise<SeedHelper | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.helpers).doc(helperId).get();
  const data = snap.data();
  if (!snap.exists || !data) return null;
  return docToSeedHelper(snap.id, data);
}

export async function upsertHelper(helper: SeedHelper): Promise<SeedHelper> {
  const db = getAdminDb();
  const helperRef = db.collection(COLLECTIONS.helpers).doc(helper.id);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(helperRef);
    const existingData = snap.data();
    const createdAtTs =
      snap.exists && existingData?.createdAt
        ? (existingData.createdAt as Timestamp)
        : Timestamp.fromDate(
            helper.createdAt ? new Date(helper.createdAt) : new Date()
          );

    const payload = {
      id: helper.id,
      displayLabel: helper.displayLabel,
      centreCode: helper.centreCode,
      active: helper.active,
      createdAt: createdAtTs,
    };

    tx.set(helperRef, payload, { merge: true });
    return docToSeedHelper(helper.id, payload);
  });
}

// ---------------------------------------------------------------------------
// Consents & Cases
// ---------------------------------------------------------------------------

export interface CreateConsentInput {
  userId: string;
  scopes: ConsentScope[];
  purpose: string;
  lang: Lang;
  helperId?: string | null;
  personaRef?: string;
  userQuery?: string | null;
  // Route-caller fields:
  maskedUserRef?: string;
  validDays?: number;
  inputHash?: string;
  // Contract fields:
  actorMaskedRef?: string;
  dataTypes?: string[];
  fiTypes?: string[];
  validFrom?: Date;
  validTo?: Date;
}

export async function createConsentAndCase(
  input: CreateConsentInput
): Promise<{ consent: Consent; caseId: string }> {
  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const nowIso = now.toISOString();

  const validFromDate = input.validFrom ?? now;
  const validDays = input.validDays ?? 90;
  const validToDate =
    input.validTo ?? new Date(validFromDate.getTime() + validDays * 86_400_000);
  const slaDueDate = new Date(
    now.getTime() + getOfficerSlaHours() * 3_600_000
  );

  const validFromTs = Timestamp.fromDate(validFromDate);
  const validToTs = Timestamp.fromDate(validToDate);
  const slaDueTs = Timestamp.fromDate(slaDueDate);

  const dataTypes = input.dataTypes ?? deriveDataTypes(input.scopes);
  const fiTypes = input.fiTypes ?? ["DEPOSIT", "UPI"];
  const personaRef = input.personaRef ?? "kirana-lakshmi";
  const maskedUserRef = maskActorRef(
    input.actorMaskedRef ?? input.maskedUserRef ?? input.userId
  );

  const timeline: TimelineEntry[] = [
    { status: "SUBMITTED", at: nowIso, note: "Case initiated" },
    { status: "CONSENT_RECORDED", at: nowIso, note: "Consent granted" },
  ];

  const consentId = randomUUID();
  const caseId = randomUUID();
  const auditId = randomUUID();

  const consentRef = db.collection(COLLECTIONS.consents).doc(consentId);
  const caseRef = db.collection(COLLECTIONS.cases).doc(caseId);
  const auditRef = db.collection(COLLECTIONS.auditLog).doc(auditId);
  const helperRef = input.helperId
    ? db.collection(COLLECTIONS.helpers).doc(input.helperId)
    : null;

  const result = await db.runTransaction(async (tx) => {
    // All reads before any writes
    const helperSnap = helperRef ? await tx.get(helperRef) : null;

    if (helperRef && helperSnap && !helperSnap.exists && input.helperId) {
      tx.set(helperRef, {
        id: input.helperId,
        displayLabel: `CSC Helper ${input.helperId}`,
        centreCode: "CSC-LIVE",
        active: true,
        createdAt: nowTs,
      });
    }

    const consentDoc = {
      id: consentId,
      userId: input.userId,
      scopes: input.scopes,
      purpose: input.purpose,
      dataTypes,
      fiTypes,
      validFrom: validFromTs,
      validTo: validToTs,
      status: "ACTIVE" as const,
      lang: input.lang,
      helperId: input.helperId ?? null,
      withdrawnAt: null,
      createdAt: nowTs,
    };

    const caseDoc = {
      id: caseId,
      userId: input.userId,
      maskedUserRef,
      consentId,
      profileId: null,
      personaRef,
      lang: input.lang,
      status: "CONSENT_RECORDED" as CaseStatus,
      userQuery: input.userQuery ?? null,
      helperId: input.helperId ?? null,
      assistedMode: Boolean(
        input.helperId || input.scopes.includes("assisted_help")
      ),
      explanation: null,
      aiTier: "none" as const,
      confidence: null,
      needsHuman: false,
      escalationReason: null,
      timeline,
      slaDueAt: slaDueTs,
      slaBreached: false,
      createdAt: nowTs,
      updatedAt: nowTs,
    };

    const auditDoc = {
      id: auditId,
      ts: nowTs,
      actorType: "user" as AuditActorType,
      actorRef: maskedUserRef,
      actorRefLower: maskedUserRef.toLowerCase(),
      role: "user" as Role,
      action: "CONSENT_GIVEN" as AuditAction,
      caseId,
      modelTier: "none" as const,
      confidence: null,
      inputHash: input.inputHash ?? null,
      outputSummary: `Consent granted for ${input.scopes.join(", ")}`,
      metadata: sanitizeMetadata({
        consentId,
        scopes: input.scopes,
        lang: input.lang,
        validDays,
      }),
    };

    tx.set(consentRef, consentDoc);
    tx.set(caseRef, caseDoc);
    tx.set(auditRef, auditDoc);

    const consentOut: Consent = {
      id: consentId,
      userId: input.userId,
      scopes: input.scopes,
      purpose: input.purpose,
      dataTypes,
      fiTypes,
      validFrom: validFromDate.toISOString(),
      validTo: validToDate.toISOString(),
      status: "ACTIVE",
      lang: input.lang,
      helperId: input.helperId ?? null,
      createdAt: nowIso,
      withdrawnAt: null,
    };

    return { consent: consentOut, caseId };
  });

  await Promise.all([
    cache.invalidateTag(`user:${input.userId}`),
    cache.invalidateTag("officer-queue"),
  ]);
  return result;
}

export async function getConsentById(
  consentId: string
): Promise<SeedConsent | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.consents).doc(consentId).get();
  const data = snap.data();
  if (!snap.exists || !data) return null;
  return docToSeedConsent(snap.id, data);
}

export type WithdrawConsentResult =
  | { ok: false; status: "NOT_FOUND"; code: "NOT_FOUND" }
  | { ok: false; status: "FORBIDDEN"; code: "FORBIDDEN" }
  | {
      ok: false;
      status: "ALREADY_WITHDRAWN";
      code: "CONSENT_ALREADY_WITHDRAWN";
      consentId: string;
    }
  | {
      ok: true;
      withdrawn: true;
      status: "WITHDRAWN";
      consentId: string;
      closedCaseIds: string[];
      deletedProfilesCount: number;
    };

export async function withdrawConsentTransaction(input: {
  consentId: string;
  userId: string;
  maskedUserRef?: string;
  actorMaskedRef?: string;
  caseId?: string;
  reason?: string;
}): Promise<WithdrawConsentResult> {
  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const nowIso = now.toISOString();
  const maskedActor = maskActorRef(
    input.actorMaskedRef ?? input.maskedUserRef ?? input.userId
  );

  const consentRef = db.collection(COLLECTIONS.consents).doc(input.consentId);
  const touchedCaseIds = new Set<string>();

  const result = await db.runTransaction(async (tx) => {
    // 1. Read consent
    const consentSnap = await tx.get(consentRef);
    const consentData = consentSnap.data();
    if (!consentSnap.exists || !consentData) {
      return {
        ok: false,
        status: "NOT_FOUND",
        code: "NOT_FOUND",
      } as const;
    }

    const consentUserId = String(consentData.userId ?? "");
    if (consentUserId !== input.userId) {
      return {
        ok: false,
        status: "FORBIDDEN",
        code: "FORBIDDEN",
      } as const;
    }

    if (consentData.status === "WITHDRAWN") {
      return {
        ok: false,
        status: "ALREADY_WITHDRAWN",
        code: "CONSENT_ALREADY_WITHDRAWN",
        consentId: consentSnap.id,
      } as const;
    }

    // 2. Read derived profiles for this consent
    const profilesSnap = await tx.get(
      db
        .collection(COLLECTIONS.profiles)
        .where("consentId", "==", consentSnap.id)
    );

    // 3. Read dependent cases for this user & consent (+ optional explicit caseId)
    const casesSnap = await tx.get(
      db
        .collection(COLLECTIONS.cases)
        .where("userId", "==", input.userId)
        .where("consentId", "==", consentSnap.id)
    );

    const explicitCaseSnap = input.caseId
      ? await tx.get(db.collection(COLLECTIONS.cases).doc(input.caseId))
      : null;

    const caseDocMap = new Map<string, QueryDocumentSnapshot<DocumentData>>();
    for (const doc of casesSnap.docs) {
      caseDocMap.set(doc.id, doc);
    }

    const removedProfileIds = new Set(profilesSnap.docs.map((d) => d.id));
    const closedCaseIds: string[] = [];
    const casesToClose = new Map<string, QueryDocumentSnapshot<DocumentData>>();

    for (const cDoc of casesSnap.docs) {
      const cStatus = cDoc.data().status as CaseStatus;
      if (OPEN_CASE_STATUSES.includes(cStatus)) {
        casesToClose.set(cDoc.id, cDoc);
        closedCaseIds.push(cDoc.id);
      }
    }

    if (explicitCaseSnap && explicitCaseSnap.exists) {
      const expData = explicitCaseSnap.data();
      if (
        expData &&
        expData.userId === input.userId &&
        expData.consentId === consentSnap.id &&
        OPEN_CASE_STATUSES.includes(expData.status as CaseStatus) &&
        !casesToClose.has(explicitCaseSnap.id)
      ) {
        casesToClose.set(
          explicitCaseSnap.id,
          explicitCaseSnap as QueryDocumentSnapshot<DocumentData>
        );
        caseDocMap.set(
          explicitCaseSnap.id,
          explicitCaseSnap as QueryDocumentSnapshot<DocumentData>
        );
        closedCaseIds.push(explicitCaseSnap.id);
      }
    }

    // 4. Read referrals for any closed cases BEFORE any writes
    const referralDocsToClose: QueryDocumentSnapshot<DocumentData>[] = [];
    if (closedCaseIds.length > 0) {
      for (const chunk of chunkArray(closedCaseIds, 30)) {
        const refSnap = await tx.get(
          db.collection(COLLECTIONS.referrals).where("caseId", "in", chunk)
        );
        for (const rDoc of refSnap.docs) {
          const rStatus = rDoc.data().status as CaseStatus;
          if (OPEN_CASE_STATUSES.includes(rStatus)) {
            referralDocsToClose.push(rDoc);
          }
        }
      }
    }

    // 5. Perform all writes after all reads
    tx.update(consentRef, {
      status: "WITHDRAWN",
      withdrawnAt: nowTs,
    });

    for (const pDoc of profilesSnap.docs) {
      tx.delete(pDoc.ref);
    }

    for (const [cId, cDoc] of caseDocMap.entries()) {
      const cData = cDoc.data();
      if (casesToClose.has(cId)) {
        const existingTimeline = Array.isArray(cData.timeline)
          ? (cData.timeline as TimelineEntry[])
          : [];
        const nextTimeline: TimelineEntry[] = [
          ...existingTimeline,
          {
            status: "WITHDRAWN",
            at: nowIso,
            note: input.reason ?? "Consent withdrawn by user",
          },
        ];
        tx.update(cDoc.ref, {
          status: "WITHDRAWN",
          profileId: null,
          updatedAt: nowTs,
          timeline: nextTimeline,
        });
        touchedCaseIds.add(cId);
      } else if (
        typeof cData.profileId === "string" &&
        removedProfileIds.has(cData.profileId)
      ) {
        tx.update(cDoc.ref, {
          profileId: null,
          updatedAt: nowTs,
        });
        touchedCaseIds.add(cId);
      }
    }

    for (const rDoc of referralDocsToClose) {
      tx.update(rDoc.ref, { status: "WITHDRAWN" });
    }

    const auditId = randomUUID();
    const auditRef = db.collection(COLLECTIONS.auditLog).doc(auditId);
    tx.set(auditRef, {
      id: auditId,
      ts: nowTs,
      actorType: "user" as AuditActorType,
      actorRef: maskedActor,
      actorRefLower: maskedActor.toLowerCase(),
      role: "user" as Role,
      action: "CONSENT_WITHDRAWN" as AuditAction,
      caseId: input.caseId ?? closedCaseIds[0] ?? null,
      modelTier: "none" as const,
      confidence: null,
      inputHash: null,
      outputSummary: `Consent withdrawn; deleted ${profilesSnap.size} profile(s), closed ${closedCaseIds.length} case(s)`,
      metadata: sanitizeMetadata({
        consentId: consentSnap.id,
        closedCaseIds,
        deletedProfilesCount: profilesSnap.size,
        reason: input.reason,
      }),
    });

    return {
      ok: true,
      withdrawn: true,
      status: "WITHDRAWN",
      consentId: consentSnap.id,
      closedCaseIds,
      deletedProfilesCount: profilesSnap.size,
    } as const;
  });

  if (result.ok) {
    if (input.caseId) {
      touchedCaseIds.add(input.caseId);
    }
    await Promise.all([
      cache.invalidateTag(`user:${input.userId}`),
      cache.invalidateTag("officer-queue"),
      ...Array.from(touchedCaseIds).map((cId) =>
        cache.invalidateTag(`case:${cId}`)
      ),
    ]);
  }
  return result;
}

async function hydrateCaseSummaries(
  caseList: SeedCase[]
): Promise<CaseSummary[]> {
  if (caseList.length === 0) return [];
  const db = getAdminDb();

  const profileIds = Array.from(
    new Set(
      caseList.map((c) => c.profileId).filter((id): id is string => Boolean(id))
    )
  );
  const caseIds = caseList.map((c) => c.id);

  // Batch fetch profiles via db.getAll (no 30-item limit)
  const profileMap = new Map<string, SeedProfile>();
  if (profileIds.length > 0) {
    const profileRefs = profileIds.map((id) =>
      db.collection(COLLECTIONS.profiles).doc(id)
    );
    const profileSnaps = await db.getAll(...profileRefs);
    for (const snap of profileSnaps) {
      const data = snap.data();
      if (snap.exists && data) {
        profileMap.set(snap.id, docToSeedProfile(snap.id, data));
      }
    }
  }

  // Fetch latest referral per caseId (chunked `in` query uses single-field index on caseId)
  const referralMap = new Map<string, SeedReferral>();
  for (const chunk of chunkArray(caseIds, 30)) {
    const refSnap = await db
      .collection(COLLECTIONS.referrals)
      .where("caseId", "in", chunk)
      .get();
    for (const doc of refSnap.docs) {
      const ref = docToSeedReferral(doc.id, doc.data());
      const existing = referralMap.get(ref.caseId);
      if (!existing || ref.createdAt > existing.createdAt) {
        referralMap.set(ref.caseId, ref);
      }
    }
  }

  // Fallback user lookup only if any case doc lacked maskedUserRef
  const missingMaskedUserIds = Array.from(
    new Set(
      caseList
        .filter((c) => !c.maskedUserRef)
        .map((c) => c.userId)
    )
  );
  const userMaskedMap = new Map<string, string>();
  if (missingMaskedUserIds.length > 0) {
    const userRefs = missingMaskedUserIds.map((id) =>
      db.collection(COLLECTIONS.users).doc(id)
    );
    const userSnaps = await db.getAll(...userRefs);
    for (const snap of userSnaps) {
      const data = snap.data();
      if (snap.exists && data && typeof data.maskedRef === "string") {
        userMaskedMap.set(snap.id, data.maskedRef);
      }
    }
  }

  return caseList.map((c) =>
    buildCaseSummary({
      c,
      maskedUserRef:
        c.maskedUserRef ??
        userMaskedMap.get(c.userId) ??
        maskActorRef(c.userId),
      profile: c.profileId ? (profileMap.get(c.profileId) ?? null) : null,
      referral: referralMap.get(c.id) ?? null,
    })
  );
}

export async function getCaseWithDetails(caseId: string): Promise<{
  summary: CaseSummary;
  consent: Consent | null;
} | null> {
  return cache.wrap(
    cacheKey("case", `${caseId}:details`),
    20,
    async () => {
      const db = getAdminDb();
      const caseSnap = await db.collection(COLLECTIONS.cases).doc(caseId).get();
      const caseData = caseSnap.data();
      if (!caseSnap.exists || !caseData) return null;

      const seedCase = docToSeedCase(caseSnap.id, caseData);

      const [profileSnap, referralsSnap, consentSnap, userSnap] = await Promise.all([
        seedCase.profileId
          ? db.collection(COLLECTIONS.profiles).doc(seedCase.profileId).get()
          : Promise.resolve(null),
        db
          .collection(COLLECTIONS.referrals)
          .where("caseId", "==", seedCase.id)
          .orderBy("createdAt", "desc")
          .limit(1)
          .get(),
        seedCase.consentId
          ? db.collection(COLLECTIONS.consents).doc(seedCase.consentId).get()
          : Promise.resolve(null),
        seedCase.maskedUserRef
          ? Promise.resolve(null)
          : db.collection(COLLECTIONS.users).doc(seedCase.userId).get(),
      ]);

      const profileData = profileSnap?.data();
      const profile =
        profileSnap && profileSnap.exists && profileData
          ? docToSeedProfile(profileSnap.id, profileData)
          : null;

      const firstRefDoc = referralsSnap.docs[0];
      const referral = firstRefDoc
        ? docToSeedReferral(firstRefDoc.id, firstRefDoc.data())
        : null;

      const consentData = consentSnap?.data();
      const consent: Consent | null =
        consentSnap && consentSnap.exists && consentData
          ? docToSeedConsent(consentSnap.id, consentData)
          : null;

      const userData = userSnap?.data();
      const maskedUserRef =
        seedCase.maskedUserRef ??
        (userData && typeof userData.maskedRef === "string"
          ? userData.maskedRef
          : maskActorRef(seedCase.userId));

      return {
        summary: buildCaseSummary({
          c: seedCase,
          maskedUserRef,
          profile,
          referral,
        }),
        consent,
      };
    },
    { tags: [`case:${caseId}`] }
  );
}

export async function listCasesForUser(userId: string): Promise<CaseSummary[]> {
  return cache.wrap(
    cacheKey("user", `${userId}:cases`),
    20,
    async () => {
      const db = getAdminDb();
      const snap = await db
        .collection(COLLECTIONS.cases)
        .where("userId", "==", userId)
        .orderBy("createdAt", "desc")
        .limit(100)
        .get();
      const caseList = snap.docs.map((d) => docToSeedCase(d.id, d.data()));
      return hydrateCaseSummaries(caseList);
    },
    { tags: [`user:${userId}`] }
  );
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

const OFFICER_QUEUE_CACHE_OPTS = {
  tags: ["officer-queue"],
  swrSeconds: 60,
};

export async function listOfficerQueue(params: {
  filter: OfficerQueueFilter;
  sort: OfficerQueueSort;
}): Promise<{ cases: CaseSummary[]; counts: Record<string, number> }> {
  const hydrated = await cache.wrap(
    cacheKey("officer", "queue:base"),
    30,
    async () => {
      const db = getAdminDb();
      const snap = await db
        .collection(COLLECTIONS.cases)
        .orderBy("createdAt", "desc")
        .limit(250)
        .get();
      const allCases = snap.docs.map((d) => docToSeedCase(d.id, d.data()));
      return hydrateCaseSummaries(allCases);
    },
    OFFICER_QUEUE_CACHE_OPTS
  );

  const counts: Record<string, number> = {
    all: hydrated.length,
    needs_human: hydrated.filter(
      (c) => c.needsHuman && c.status !== "WITHDRAWN"
    ).length,
    pending: hydrated.filter(
      (c) => c.status === "NEEDS_OFFICER" || c.status === "INFO_REQUESTED"
    ).length,
    approved: hydrated.filter((c) => c.status === "APPROVED").length,
    rejected: hydrated.filter((c) => c.status === "REJECTED").length,
    info_requested: hydrated.filter((c) => c.status === "INFO_REQUESTED").length,
    sla_overdue: hydrated.filter(
      (c) => c.slaBreached && c.status !== "WITHDRAWN"
    ).length,
  };

  let filtered: CaseSummary[];
  switch (params.filter) {
    case "needs_human":
      filtered = hydrated.filter(
        (c) => c.needsHuman && c.status !== "WITHDRAWN"
      );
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
      filtered = hydrated.filter(
        (c) => c.slaBreached && c.status !== "WITHDRAWN"
      );
      break;
    case "all":
    default:
      filtered = [...hydrated];
  }

  filtered.sort((a, b) => {
    if (params.sort === "age") {
      return a.createdAt.localeCompare(b.createdAt);
    }
    if (a.slaBreached !== b.slaBreached) return a.slaBreached ? -1 : 1;
    const aNeeds = a.status === "NEEDS_OFFICER" || a.needsHuman;
    const bNeeds = b.status === "NEEDS_OFFICER" || b.needsHuman;
    if (aNeeds !== bNeeds) return aNeeds ? -1 : 1;
    return a.slaDueAt.localeCompare(b.slaDueAt);
  });

  return { cases: filtered, counts };
}

export type SaveProfileInput =
  | {
      caseId: string;
      consentId: string;
      userId: string;
      profile: {
        personaRef: string;
        score: number | null;
        band: ScoreBand | null;
        reasons: ProfileReason[];
        subScores: FactorSubScore[];
        dataSufficient: boolean;
        sourcesUsed: ConsentScope[];
        degraded: boolean;
        builtAt: string;
      };
    }
  | {
      caseId: string;
      userId: string;
      consentId: string;
      personaRef: string;
      score: number | null;
      band: ScoreBand | null;
      reasons: ProfileReason[];
      subScores: FactorSubScore[];
      dataSufficient: boolean;
      sourcesUsed: ConsentScope[];
      degraded: boolean;
      expiresAt: string;
      actorMaskedRef: string;
    };

export async function saveProfileAndUpdateCase(
  input: SaveProfileInput
): Promise<{ profileId: string; builtAt: string; caseStatus: CaseStatus }> {
  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const nowIso = now.toISOString();

  const normalized =
    "profile" in input
      ? {
          personaRef: input.profile.personaRef,
          score: input.profile.score,
          band: input.profile.band,
          reasons: input.profile.reasons,
          subScores: input.profile.subScores,
          dataSufficient: input.profile.dataSufficient,
          sourcesUsed: input.profile.sourcesUsed,
          degraded: input.profile.degraded,
          builtAtIso: input.profile.builtAt || nowIso,
          expiresAtTs: Timestamp.fromDate(
            new Date(now.getTime() + 30 * 86_400_000)
          ),
        }
      : {
          personaRef: input.personaRef,
          score: input.score,
          band: input.band,
          reasons: input.reasons,
          subScores: input.subScores,
          dataSufficient: input.dataSufficient,
          sourcesUsed: input.sourcesUsed,
          degraded: input.degraded,
          builtAtIso: nowIso,
          expiresAtTs: toTimestamp(input.expiresAt),
        };

  const profileId = randomUUID();
  const profileRef = db.collection(COLLECTIONS.profiles).doc(profileId);
  const caseRef = db.collection(COLLECTIONS.cases).doc(input.caseId);
  const consentRef = db.collection(COLLECTIONS.consents).doc(input.consentId);

  const result = await db.runTransaction(async (tx) => {
    const [caseSnap, consentSnap] = await Promise.all([
      tx.get(caseRef),
      tx.get(consentRef),
    ]);
    const caseData = caseSnap.data();
    const consentData = consentSnap.data();

    if (!caseSnap.exists || !caseData || !consentSnap.exists || !consentData) {
      throw new StoreStateError(404, "NOT_FOUND", "errors.case_or_consent_not_found");
    }
    if (
      caseData.status === "WITHDRAWN" ||
      consentData.status === "WITHDRAWN"
    ) {
      throw new StoreStateError(403, "CONSENT_WITHDRAWN", "errors.consent_withdrawn");
    }

    tx.set(profileRef, {
      id: profileId,
      userId: input.userId,
      consentId: input.consentId,
      personaRef: normalized.personaRef,
      score: normalized.score,
      band: normalized.band,
      reasons: normalized.reasons,
      subScores: normalized.subScores,
      dataSufficient: normalized.dataSufficient,
      sourcesUsed: normalized.sourcesUsed,
      degraded: normalized.degraded,
      synthetic: true,
      expiresAt: normalized.expiresAtTs,
      builtAt: toTimestamp(normalized.builtAtIso),
    });

    const existingTimeline = Array.isArray(caseData.timeline)
      ? (caseData.timeline as TimelineEntry[])
      : [];
    const nextTimeline: TimelineEntry[] = [
      ...existingTimeline,
      {
        status: "PROFILE_BUILT",
        at: nowIso,
        note: `Score ${normalized.score ?? "N/A"} (${normalized.band ?? "N/A"})`,
      },
    ];
    tx.update(caseRef, {
      profileId,
      personaRef: normalized.personaRef,
      status: "PROFILE_BUILT",
      updatedAt: nowTs,
      timeline: nextTimeline,
    });

    return {
      profileId,
      builtAt: normalized.builtAtIso,
      caseStatus: "PROFILE_BUILT" as CaseStatus,
    };
  });

  await Promise.all([
    cache.invalidateTag(`user:${input.userId}`),
    cache.invalidateTag(`case:${input.caseId}`),
    cache.invalidateTag("officer-queue"),
  ]);
  return result;
}

export type SaveExplanationInput =
  | {
      caseId: string;
      explanation: Explanation;
      caseStatus: CaseStatus;
      escalated: boolean;
      escalationReason: string | null;
    }
  | {
      caseId: string;
      explanation: Explanation;
      aiTier: AiTier | "none";
      confidence: number;
      needsHuman: boolean;
      escalationReason?: string | null;
      actorRole?: Role;
    };

export async function saveExplanationAndUpdateCase(
  input: SaveExplanationInput
): Promise<{ caseStatus: CaseStatus }> {
  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const nowIso = now.toISOString();

  const normalized =
    "caseStatus" in input
      ? {
          caseStatus: input.caseStatus,
          aiTier: (input.explanation.tier ?? "template") as AiTier | "none",
          confidence: input.explanation.confidence,
          needsHuman: input.escalated,
          escalationReason: input.escalationReason,
        }
      : {
          caseStatus: (input.needsHuman
            ? "NEEDS_OFFICER"
            : "EXPLAINED") as CaseStatus,
          aiTier: input.aiTier,
          confidence: input.confidence,
          needsHuman: input.needsHuman,
          escalationReason: input.escalationReason ?? null,
        };

  const caseRef = db.collection(COLLECTIONS.cases).doc(input.caseId);
  let affectedUserId: string | null = null;

  const result = await db.runTransaction(async (tx) => {
    const caseSnap = await tx.get(caseRef);
    const caseData = caseSnap.data();
    if (!caseSnap.exists || !caseData) {
      throw new StoreStateError(404, "NOT_FOUND", "errors.case_not_found");
    }
    if (caseData.status === "WITHDRAWN") {
      throw new StoreStateError(403, "CONSENT_WITHDRAWN", "errors.consent_withdrawn");
    }
    affectedUserId =
      typeof caseData.userId === "string" ? caseData.userId : null;

    const existingTimeline = Array.isArray(caseData.timeline)
      ? (caseData.timeline as TimelineEntry[])
      : [];
    const nextTimeline: TimelineEntry[] = [
      ...existingTimeline,
      {
        status: normalized.caseStatus,
        at: nowIso,
        note: normalized.needsHuman
          ? (normalized.escalationReason ?? "Escalated to officer")
          : "AI explanation generated",
      },
    ];

    tx.update(caseRef, {
      explanation: input.explanation,
      aiTier: normalized.aiTier,
      confidence: normalized.confidence,
      needsHuman: normalized.needsHuman,
      escalationReason: normalized.escalationReason,
      status: normalized.caseStatus,
      updatedAt: nowTs,
      timeline: nextTimeline,
    });

    return { caseStatus: normalized.caseStatus };
  });

  await Promise.all([
    ...(affectedUserId ? [cache.invalidateTag(`user:${affectedUserId}`)] : []),
    cache.invalidateTag(`case:${input.caseId}`),
    cache.invalidateTag("officer-queue"),
  ]);
  return result;
}

export async function createReferralAndUpdateCase(input: {
  caseId: string;
  lenderRef: string;
  userId?: string;
  actorMaskedRef?: string;
}): Promise<{ referral: Referral; caseStatus: CaseStatus }> {
  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const nowIso = now.toISOString();
  const referralId = randomUUID();
  const externalRef = `SYNTH-REF-${Math.floor(100000 + Math.random() * 900000)}`;

  const caseRef = db.collection(COLLECTIONS.cases).doc(input.caseId);
  const referralRef = db.collection(COLLECTIONS.referrals).doc(referralId);
  let affectedUserId: string | null = null;

  const result = await db.runTransaction(async (tx) => {
    const caseSnap = await tx.get(caseRef);
    const caseData = caseSnap.data();
    if (!caseSnap.exists || !caseData) {
      throw new StoreStateError(404, "NOT_FOUND", "errors.case_not_found");
    }
    const currentStatus = caseData.status as CaseStatus;
    if (currentStatus === "WITHDRAWN") {
      throw new StoreStateError(403, "CONSENT_WITHDRAWN", "errors.consent_withdrawn");
    }
    if (TERMINAL_CASE_STATUSES.includes(currentStatus)) {
      throw new StoreStateError(409, "CASE_CLOSED", "errors.case_closed");
    }

    const resolvedUserId =
      input.userId ?? (typeof caseData.userId === "string" ? caseData.userId : "");
    affectedUserId = resolvedUserId || null;

    const referralDoc = {
      id: referralId,
      caseId: input.caseId,
      userId: resolvedUserId,
      lenderRef: input.lenderRef,
      externalRef,
      status: "NEEDS_OFFICER" as CaseStatus,
      officerId: null,
      reason: null,
      decidedAt: null,
      createdAt: nowTs,
    };

    tx.set(referralRef, referralDoc);

    const existingTimeline = Array.isArray(caseData.timeline)
      ? (caseData.timeline as TimelineEntry[])
      : [];
    const nextTimeline: TimelineEntry[] = [
      ...existingTimeline,
      {
        status: "NEEDS_OFFICER",
        at: nowIso,
        note: `Referral created for ${input.lenderRef}`,
      },
    ];
    tx.update(caseRef, {
      status: "NEEDS_OFFICER",
      needsHuman: true,
      updatedAt: nowTs,
      timeline: nextTimeline,
    });

    const referralOut: Referral = {
      id: referralId,
      caseId: input.caseId,
      lenderRef: input.lenderRef,
      externalRef,
      status: "NEEDS_OFFICER",
      officerId: null,
      reason: null,
      decidedAt: null,
      createdAt: nowIso,
    };

    return {
      referral: referralOut,
      caseStatus: "NEEDS_OFFICER" as CaseStatus,
    };
  });

  await Promise.all([
    ...(affectedUserId ? [cache.invalidateTag(`user:${affectedUserId}`)] : []),
    cache.invalidateTag(`case:${input.caseId}`),
    cache.invalidateTag("officer-queue"),
  ]);
  return result;
}

export type OfficerDecisionType = "APPROVED" | "REJECTED" | "INFO_REQUESTED";

export type OfficerDecisionResult =
  | { ok: false; status: "NOT_FOUND"; code: "NOT_FOUND" }
  | { ok: false; status: "CONSENT_WITHDRAWN"; code: "CONSENT_WITHDRAWN" }
  | {
      ok: true;
      caseId: string;
      status: CaseStatus;
      caseStatus: CaseStatus;
      referral: Referral | null;
      decidedAt: string;
      slaBreached: boolean;
    };

export async function recordOfficerDecision(input: {
  caseId: string;
  officerId: string;
  maskedOfficerRef?: string;
  officerMaskedRef?: string;
  officerRole?: Role;
  decision: OfficerDecisionType;
  reason: string;
}): Promise<OfficerDecisionResult> {
  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const nowIso = now.toISOString();

  const decisionActionMap: Record<OfficerDecisionType, AuditAction> = {
    APPROVED: "OFFICER_APPROVED",
    REJECTED: "OFFICER_REJECTED",
    INFO_REQUESTED: "OFFICER_INFO_REQUESTED",
  };

  const caseRef = db.collection(COLLECTIONS.cases).doc(input.caseId);
  let affectedUserId: string | null = null;

  const result = await db.runTransaction(async (tx) => {
    // 1. Read case
    const caseSnap = await tx.get(caseRef);
    const caseData = caseSnap.data();
    if (!caseSnap.exists || !caseData) {
      return { ok: false, status: "NOT_FOUND", code: "NOT_FOUND" } as const;
    }
    affectedUserId =
      typeof caseData.userId === "string" ? caseData.userId : null;

    // 2. Read consent (if any)
    const consentId =
      typeof caseData.consentId === "string" ? caseData.consentId : null;
    const consentSnap = consentId
      ? await tx.get(db.collection(COLLECTIONS.consents).doc(consentId))
      : null;
    const consentData = consentSnap?.data();

    if (
      caseData.status === "WITHDRAWN" ||
      consentData?.status === "WITHDRAWN"
    ) {
      return {
        ok: false,
        status: "CONSENT_WITHDRAWN",
        code: "CONSENT_WITHDRAWN",
      } as const;
    }

    // 3. Read latest referral BEFORE any writes
    const referralsSnap = await tx.get(
      db
        .collection(COLLECTIONS.referrals)
        .where("caseId", "==", caseSnap.id)
        .orderBy("createdAt", "desc")
        .limit(1)
    );
    const latestRefDoc = referralsSnap.docs[0] ?? null;

    // 4. Compute updates & perform all writes
    const slaDueMs = timestampToMillis(caseData.slaDueAt as TimestampValue);
    const slaBreached =
      Boolean(caseData.slaBreached) ||
      (slaDueMs > 0 && now.getTime() > slaDueMs);

    const existingTimeline = Array.isArray(caseData.timeline)
      ? (caseData.timeline as TimelineEntry[])
      : [];
    const nextTimeline: TimelineEntry[] = [
      ...existingTimeline,
      { status: input.decision, at: nowIso, note: input.reason },
    ];

    tx.update(caseRef, {
      status: input.decision,
      needsHuman: input.decision === "INFO_REQUESTED",
      slaBreached,
      updatedAt: nowTs,
      timeline: nextTimeline,
    });

    let updatedRef: Referral | null = null;
    if (latestRefDoc) {
      const refUpdate = {
        status: input.decision,
        officerId: input.officerId,
        reason: input.reason,
        decidedAt: nowTs,
      };
      tx.update(latestRefDoc.ref, refUpdate);
      updatedRef = docToSeedReferral(latestRefDoc.id, {
        ...latestRefDoc.data(),
        ...refUpdate,
      });
    }

    const actionId = randomUUID();
    const actionRef = db.collection(COLLECTIONS.officerActions).doc(actionId);
    tx.set(actionRef, {
      id: actionId,
      caseId: caseSnap.id,
      referralId: latestRefDoc?.id ?? null,
      officerId: input.officerId,
      decision: input.decision,
      reason: input.reason,
      createdAt: nowTs,
    });

    const maskedOfficer = maskActorRef(
      input.officerMaskedRef ?? input.maskedOfficerRef ?? input.officerId
    );
    const decisionAuditId = randomUUID();
    tx.set(db.collection(COLLECTIONS.auditLog).doc(decisionAuditId), {
      id: decisionAuditId,
      ts: nowTs,
      actorType: "officer" as AuditActorType,
      actorRef: maskedOfficer,
      actorRefLower: maskedOfficer.toLowerCase(),
      role: input.officerRole ?? ("officer" as Role),
      action: decisionActionMap[input.decision],
      caseId: caseSnap.id,
      modelTier: "none" as const,
      confidence: null,
      inputHash: null,
      outputSummary: `Officer recorded ${input.decision}`,
      metadata: sanitizeMetadata({
        decision: input.decision,
        referralId: latestRefDoc?.id ?? null,
        slaBreached,
      }),
    });

    if (slaBreached) {
      const slaAuditId = randomUUID();
      tx.set(db.collection(COLLECTIONS.auditLog).doc(slaAuditId), {
        id: slaAuditId,
        ts: nowTs,
        actorType: "system" as AuditActorType,
        actorRef: "sys_***00",
        actorRefLower: "sys_***00",
        role: input.officerRole ?? ("officer" as Role),
        action: "SLA_BREACH" as AuditAction,
        caseId: caseSnap.id,
        modelTier: "none" as const,
        confidence: null,
        inputHash: null,
        outputSummary: "Officer decision recorded past SLA due deadline",
        metadata: sanitizeMetadata({
          slaDueAt: timestampToIso(caseData.slaDueAt as TimestampValue),
          decidedAt: nowIso,
        }),
      });
    }

    return {
      ok: true,
      caseId: caseSnap.id,
      status: input.decision,
      caseStatus: input.decision,
      referral: updatedRef,
      decidedAt: nowIso,
      slaBreached,
    } as const;
  });

  if (result.ok) {
    await Promise.all([
      ...(affectedUserId ? [cache.invalidateTag(`user:${affectedUserId}`)] : []),
      cache.invalidateTag(`case:${input.caseId}`),
      cache.invalidateTag("officer-queue"),
    ]);
  }
  return result;
}

export async function setCaseAssistedMode(input: {
  caseId: string;
  userId: string;
  assistedMode: boolean;
  helperId?: string | null;
}): Promise<"NOT_FOUND" | "FORBIDDEN" | "UPDATED"> {
  const db = getAdminDb();
  const caseRef = db.collection(COLLECTIONS.cases).doc(input.caseId);

  const outcome = await db.runTransaction(async (tx) => {
    const snap = await tx.get(caseRef);
    const data = snap.data();
    if (!snap.exists || !data) {
      return "NOT_FOUND";
    }
    if (data.userId !== input.userId) {
      return "FORBIDDEN";
    }

    const nextHelperId = input.assistedMode
      ? (input.helperId ?? (data.helperId as string | null) ?? null)
      : ((data.helperId as string | null) ?? null);

    tx.update(caseRef, {
      assistedMode: input.assistedMode,
      helperId: nextHelperId,
      updatedAt: Timestamp.fromDate(new Date()),
    });
    return "UPDATED";
  });

  if (outcome === "UPDATED") {
    await Promise.all([
      cache.invalidateTag(`user:${input.userId}`),
      cache.invalidateTag(`case:${input.caseId}`),
      cache.invalidateTag("officer-queue"),
    ]);
  }
  return outcome;
}

// ---------------------------------------------------------------------------
// Audit Log (Append-Only)
// ---------------------------------------------------------------------------

export interface AppendAuditEventInput {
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
}

function buildAuditRecord(
  input: AppendAuditEventInput,
  now: Date,
  nowTs: Timestamp
): { id: string; docData: Record<string, unknown>; event: AuditEvent } {
  const id = randomUUID();
  const maskedActor = maskActorRef(input.actorRef);
  const sanitizedMeta = sanitizeMetadata(input.metadata);

  const docData = {
    id,
    ts: nowTs,
    actorType: input.actorType,
    actorRef: maskedActor,
    actorRefLower: maskedActor.toLowerCase(),
    role: input.role,
    action: input.action,
    caseId: input.caseId ?? null,
    modelTier: input.modelTier ?? "none",
    confidence: input.confidence ?? null,
    inputHash: input.inputHash ?? null,
    outputSummary: input.outputSummary ?? null,
    metadata: sanitizedMeta,
  };

  const event: AuditEvent = {
    id,
    ts: now.toISOString(),
    actorType: input.actorType,
    actorRef: maskedActor,
    role: input.role,
    action: input.action,
    caseId: input.caseId ?? null,
    modelTier: input.modelTier ?? "none",
    confidence: input.confidence ?? null,
    inputHash: input.inputHash ?? null,
    outputSummary: input.outputSummary ?? null,
    metadata: sanitizedMeta,
  };

  return { id, docData, event };
}

export async function appendAuditEvent(
  input: AppendAuditEventInput
): Promise<AuditEvent> {
  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const { id, docData, event } = buildAuditRecord(input, now, nowTs);

  await db.collection(COLLECTIONS.auditLog).doc(id).create(docData);
  return event;
}

export async function appendAuditEventsBatch(
  inputs: readonly AppendAuditEventInput[]
): Promise<AuditEvent[]> {
  if (inputs.length === 0) return [];
  if (inputs.length === 1) {
    return [await appendAuditEvent(inputs[0]!)];
  }

  const db = getAdminDb();
  const now = new Date();
  const nowTs = Timestamp.fromDate(now);
  const batch = db.batch();
  const auditCol = db.collection(COLLECTIONS.auditLog);
  const events: AuditEvent[] = [];

  for (const input of inputs) {
    const { id, docData, event } = buildAuditRecord(input, now, nowTs);
    batch.create(auditCol.doc(id), docData);
    events.push(event);
  }

  await batch.commit();
  return events;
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

export async function queryAuditEventsFromStore(
  filters: AuditQueryFilters
): Promise<{
  events: AuditEvent[];
  total: number;
  page: number;
  limit: number;
}> {
  const db = getAdminDb();
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 25));

  // Uses frozen composite indexes (action + ts, caseId + ts, action + caseId + ts)
  let query: Query<DocumentData> = db.collection(COLLECTIONS.auditLog);
  if (filters.action) {
    query = query.where("action", "==", filters.action);
  }
  if (filters.caseId) {
    query = query.where("caseId", "==", filters.caseId);
  }
  if (filters.from) {
    const fromMs = new Date(filters.from).getTime();
    if (!Number.isNaN(fromMs)) {
      query = query.where("ts", ">=", Timestamp.fromMillis(fromMs));
    }
  }
  if (filters.to) {
    const toMs = new Date(filters.to).getTime();
    if (!Number.isNaN(toMs)) {
      query = query.where("ts", "<=", Timestamp.fromMillis(toMs));
    }
  }
  query = query.orderBy("ts", "desc");

  if (!filters.actor) {
    const start = (page - 1) * limit;
    const [countSnap, pageSnap] = await Promise.all([
      query.count().get(),
      query.offset(start).limit(limit).get(),
    ]);
    const total = countSnap.data().count;
    return {
      events: pageSnap.docs.map((doc) => docToAuditEvent(doc.id, doc.data())),
      total,
      page,
      limit,
    };
  }

  const snap = await query.limit(250).get();
  const q = filters.actor.toLowerCase();
  const list = snap.docs
    .map((doc) => docToAuditEvent(doc.id, doc.data()))
    .filter((e) => e.actorRef.toLowerCase().includes(q));

  const total = list.length;
  const start = (page - 1) * limit;
  return {
    events: list.slice(start, start + limit),
    total,
    page,
    limit,
  };
}

// ---------------------------------------------------------------------------
// Idempotency & Rate Limiting
// ---------------------------------------------------------------------------

export async function getIdempotencyRecord(
  key: string
): Promise<IdempotencyRecord | null> {
  const db = getAdminDb();
  const docId = hashIdempotencyKey(key);
  const snap = await db.collection(COLLECTIONS.idempotencyKeys).doc(docId).get();
  const data = snap.data();
  if (!snap.exists || !data) return null;
  return {
    key: String(data.key ?? key),
    route: String(data.route ?? ""),
    responseHash: String(data.responseHash ?? ""),
    statusCode: Number(data.statusCode ?? 200),
    responseBody:
      data.responseBody && typeof data.responseBody === "object"
        ? (data.responseBody as Record<string, unknown>)
        : {},
    createdAt: timestampToIso(data.createdAt as TimestampValue),
  };
}

export async function saveIdempotencyRecord(record: {
  key: string;
  route: string;
  responseHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
}): Promise<void> {
  const db = getAdminDb();
  const docId = hashIdempotencyKey(record.key);
  const docRef = db.collection(COLLECTIONS.idempotencyKeys).doc(docId);

  try {
    await docRef.create({
      key: record.key,
      route: record.route,
      responseHash: record.responseHash,
      statusCode: record.statusCode,
      responseBody: record.responseBody,
      createdAt: Timestamp.fromDate(new Date()),
    });
  } catch (err) {
    // Ignore ALREADY_EXISTS to preserve idempotent first-writer-wins semantics
    const code = (err as { code?: unknown } | null)?.code;
    if (code !== 6 && code !== "already-exists") {
      throw err;
    }
  }
}

export async function consumeRateLimitBucket(
  bucketKey: string,
  limit: number,
  windowMs = 60_000
): Promise<{
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterSec: number;
}> {
  const redisResult = await incrementRateLimitCounter(bucketKey, limit, windowMs);
  if (redisResult !== null) {
    return redisResult;
  }

  const db = getAdminDb();
  const docId = sanitizeBucketKey(bucketKey);
  const bucketRef = db.collection(COLLECTIONS.rateLimits).doc(docId);
  const nowMs = Date.now();
  const nowTs = Timestamp.fromMillis(nowMs);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(bucketRef);
    const data = snap.data();

    if (!snap.exists || !data) {
      tx.set(bucketRef, {
        bucketKey,
        count: 1,
        windowStart: nowTs,
        updatedAt: nowTs,
      });
      return {
        allowed: true,
        count: 1,
        remaining: Math.max(0, limit - 1),
        retryAfterSec: 0,
      };
    }

    const windowStartMs = timestampToMillis(data.windowStart as TimestampValue);
    if (nowMs - windowStartMs >= windowMs) {
      tx.set(bucketRef, {
        bucketKey,
        count: 1,
        windowStart: nowTs,
        updatedAt: nowTs,
      });
      return {
        allowed: true,
        count: 1,
        remaining: Math.max(0, limit - 1),
        retryAfterSec: 0,
      };
    }

    const currentCount = typeof data.count === "number" ? data.count : 0;
    if (currentCount >= limit) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((windowStartMs + windowMs - nowMs) / 1000)
      );
      return {
        allowed: false,
        count: currentCount,
        remaining: 0,
        retryAfterSec,
      };
    }

    const nextCount = currentCount + 1;
    tx.update(bucketRef, {
      count: nextCount,
      updatedAt: nowTs,
    });
    return {
      allowed: true,
      count: nextCount,
      remaining: Math.max(0, limit - nextCount),
      retryAfterSec: 0,
    };
  });
}
