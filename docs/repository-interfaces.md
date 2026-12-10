# Repository Interfaces Contract (`docs/repository-interfaces.md`)

**Status:** FROZEN (Phase 2 Contract)  
**Owner:** Track 2 (`lib/db/store.ts`, `lib/db/firestore.ts`, `lib/firebase/admin.ts`)

All backend API routes (`app/api/**`) and `lib/auth/session.ts` call the functions below from `@/lib/db/store`. Signatures and return DTOs remain compatible with the original contract so route handlers and UI response shapes do not change.

```ts
export type StoreMode = "firestore" | "firestore-emulator";

export interface IdempotencyRecord {
  key: string;
  route: string;
  responseHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
  createdAt: string;
}

export function getStoreMode(): StoreMode;
export async function checkStoreHealth(): Promise<{ ok: boolean; mode: StoreMode }>;

// Users
export async function getUserById(userId: string): Promise<SeedUser | null>;
export async function ensureUser(user: Partial<SeedUser> & { id: string; role: Role; maskedRef: string }): Promise<SeedUser>;
export async function updateUserProfile(
  userId: string,
  patch: Partial<Pick<SeedUser, "fullName" | "mobile" | "preferredLang" | "personaRef" | "userCategory" | "email" | "role">>
): Promise<SeedUser>;
export async function listAllUsers(): Promise<SeedUser[]>;

// Helpers
export async function getHelperById(helperId: string): Promise<SeedHelper | null>;
export async function upsertHelper(helper: SeedHelper): Promise<SeedHelper>;

// Consents & Cases
export interface CreateConsentInput {
  userId: string;
  scopes: ConsentScope[];
  purpose: string;
  dataTypes: string[];
  fiTypes: string[];
  validFrom: Date;
  validTo: Date;
  lang: Lang;
  helperId?: string | null;
  personaRef: string;
  userQuery?: string | null;
  actorMaskedRef: string;
}

export async function createConsentAndCase(
  input: CreateConsentInput
): Promise<{ consent: Consent; caseId: string }>;

export async function getConsentById(consentId: string): Promise<SeedConsent | null>;

export type WithdrawConsentResult =
  | { status: "NOT_FOUND" }
  | { status: "FORBIDDEN" }
  | { status: "ALREADY_WITHDRAWN"; consentId: string }
  | { status: "WITHDRAWN"; consentId: string; closedCaseIds: string[]; deletedProfilesCount: number };

export async function withdrawConsentTransaction(input: {
  consentId: string;
  userId: string;
  actorMaskedRef: string;
  reason?: string;
}): Promise<WithdrawConsentResult>;

export async function getCaseWithDetails(caseId: string): Promise<{
  summary: CaseSummary;
  consent: Consent | null;
} | null>;

export async function listCasesForUser(userId: string): Promise<CaseSummary[]>;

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
}): Promise<{ cases: CaseSummary[]; counts: Record<string, number> }>;

export async function saveProfileAndUpdateCase(input: {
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
}): Promise<{ profileId: string; builtAt: string; caseStatus: CaseStatus }>;

export async function saveExplanationAndUpdateCase(input: {
  caseId: string;
  explanation: Explanation;
  aiTier: AiTier | "none";
  confidence: number;
  needsHuman: boolean;
  escalationReason?: string | null;
  actorRole?: Role;
}): Promise<{ caseStatus: CaseStatus }>;

export async function createReferralAndUpdateCase(input: {
  caseId: string;
  userId: string;
  lenderRef: string;
  actorMaskedRef: string;
}): Promise<{ referral: Referral; caseStatus: CaseStatus }>;

export type OfficerDecisionType = "APPROVED" | "REJECTED" | "INFO_REQUESTED";

export type OfficerDecisionResult =
  | { status: "NOT_FOUND" }
  | { status: "CONSENT_WITHDRAWN" }
  | { status: "DECIDED"; caseId: string; caseStatus: CaseStatus; referral: Referral | null; decidedAt: string };

export async function recordOfficerDecision(input: {
  caseId: string;
  officerId: string;
  officerMaskedRef: string;
  officerRole: Role;
  decision: OfficerDecisionType;
  reason: string;
}): Promise<OfficerDecisionResult>;

export async function setCaseAssistedMode(input: {
  caseId: string;
  userId: string;
  assistedMode: boolean;
  helperId?: string | null;
}): Promise<"NOT_FOUND" | "FORBIDDEN" | "UPDATED">;

// Audit Log (Append-Only)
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
}): Promise<AuditEvent>;

export interface AuditQueryFilters {
  actor?: string;
  action?: AuditAction;
  caseId?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

export async function queryAuditEventsFromStore(
  filters: AuditQueryFilters
): Promise<{ events: AuditEvent[]; total: number; page: number; limit: number }>;

// Idempotency & Rate Limiting
export async function getIdempotencyRecord(key: string): Promise<IdempotencyRecord | null>;
export async function saveIdempotencyRecord(record: {
  key: string;
  route: string;
  responseHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
}): Promise<void>;

export async function consumeRateLimitBucket(
  bucketKey: string,
  limit: number,
  windowMs?: number
): Promise<{ allowed: boolean; count: number; retryAfterSec: number }>;
```
