import { z } from "zod";

export type Role = "user" | "officer" | "admin";
export type Lang = "en" | "hi" | "or";

export const ROLES: readonly Role[] = ["user", "officer", "admin"] as const;
export const LANGS: readonly Lang[] = ["en", "hi", "or"] as const;

export type ConsentScope =
  | "upi_summary"
  | "ledger"
  | "bill_payments"
  | "assisted_help";

export const CONSENT_SCOPES: readonly ConsentScope[] = [
  "upi_summary",
  "ledger",
  "bill_payments",
  "assisted_help",
] as const;

export type ConsentStatus = "ACTIVE" | "WITHDRAWN" | "EXPIRED";

export interface Consent {
  id: string;
  userId: string;
  scopes: ConsentScope[];
  purpose: string;
  dataTypes?: string[];
  fiTypes?: string[];
  validFrom: string;
  validTo: string;
  status: ConsentStatus;
  lang: Lang;
  helperId?: string | null;
  createdAt?: string;
  withdrawnAt?: string | null;
}

export enum ReasonCode {
  NO_CREDIT_HISTORY = "NO_CREDIT_HISTORY",
  THIN_FILE = "THIN_FILE",
  LOW_INCOME_STABILITY = "LOW_INCOME_STABILITY",
  HIGH_OUTFLOW_RATIO = "HIGH_OUTFLOW_RATIO",
  IRREGULAR_SAVINGS = "IRREGULAR_SAVINGS",
  MISSED_BILL_PAYMENTS = "MISSED_BILL_PAYMENTS",
  LOW_TXN_DIVERSITY = "LOW_TXN_DIVERSITY",
  INSUFFICIENT_DATA = "INSUFFICIENT_DATA",
  HIGH_UTILISATION = "HIGH_UTILISATION",
  MANY_ENQUIRIES = "MANY_ENQUIRIES",
}

export type ScoreBand = "EARLY" | "BUILDING" | "READY" | "STRONG";

export interface ProfileReason {
  code: ReasonCode;
  weight: number;
  direction: "positive" | "negative" | "neutral";
}

export interface FactorSubScore {
  factor:
    | "income_stability"
    | "inflow_outflow_ratio"
    | "savings_regularity"
    | "bill_consistency"
    | "txn_diversity";
  rawScore: number; // 0-100
  weight: number; // 0-1
  weightedScore: number;
}

export type BureauScenario = "NO_RECORD" | "THIN_FILE" | "LOW_SCORE" | "FAIR_FILE";

export interface CashflowProfile {
  id?: string;
  userId: string;
  personaRef: string;
  score: number | null;
  band: ScoreBand | null;
  reasons: ProfileReason[];
  subScores?: FactorSubScore[];
  dataSufficient: boolean;
  sourcesUsed: ConsentScope[];
  degraded?: boolean;
  monthsAnalyzed?: number;
  bureauScenario?: BureauScenario;
  builtAt: string;
  synthetic: true;
}

export type AiTier = "groq" | "nvidia" | "template";

export interface ExplanationReason {
  code: ReasonCode;
  plain_text: string;
}

export interface NextStep {
  id: string;
  title: string;
  why: string;
  effort: "low" | "medium" | "high";
}

export interface Explanation {
  explanation: string;
  reasons: ExplanationReason[];
  next_steps: NextStep[];
  confidence: number;
  needs_human: boolean;
  language: Lang;
  tier?: AiTier;
  smsSummary?: string;
  disclaimer?: string;
  synthetic?: true;
}

export const AiExplanationSchema = z.object({
  explanation: z.string().min(10).max(1600),
  reasons: z
    .array(
      z.object({
        code: z.nativeEnum(ReasonCode),
        plain_text: z.string().min(5).max(400),
      })
    )
    .min(1)
    .max(8),
  next_steps: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().min(3).max(160),
        why: z.string().min(5).max(400),
        effort: z.enum(["low", "medium", "high"]),
      })
    )
    .min(1)
    .max(6),
  confidence: z.number().min(0).max(1),
  needs_human: z.boolean(),
  language: z.enum(["en", "hi", "or"]),
});

export type CaseStatus =
  | "SUBMITTED"
  | "CONSENT_RECORDED"
  | "PROFILE_BUILT"
  | "EXPLAINED"
  | "NEEDS_OFFICER"
  | "APPROVED"
  | "REJECTED"
  | "INFO_REQUESTED"
  | "WITHDRAWN";

export const CASE_STATUSES: readonly CaseStatus[] = [
  "SUBMITTED",
  "CONSENT_RECORDED",
  "PROFILE_BUILT",
  "EXPLAINED",
  "NEEDS_OFFICER",
  "APPROVED",
  "REJECTED",
  "INFO_REQUESTED",
  "WITHDRAWN",
] as const;

export interface Referral {
  id: string;
  caseId: string;
  lenderRef: string;
  externalRef?: string | null;
  status: CaseStatus;
  officerId?: string | null;
  reason?: string | null;
  decidedAt?: string | null;
  createdAt?: string;
}

export type AuditActorType = "user" | "helper" | "officer" | "system" | "admin";

export type AuditAction =
  | "CONSENT_GIVEN"
  | "CONSENT_WITHDRAWN"
  | "CONNECTOR_CALL"
  | "PROFILE_BUILT"
  | "AI_EXPLANATION"
  | "AI_NEXT_STEPS"
  | "LOW_CONFIDENCE_ESCALATION"
  | "REFERRAL_CREATED"
  | "OFFICER_APPROVED"
  | "OFFICER_REJECTED"
  | "OFFICER_INFO_REQUESTED"
  | "ASSIST_STARTED"
  | "ASSIST_ENDED"
  | "SLA_BREACH"
  | "GUARDRAIL_BLOCK"
  | "RATE_LIMITED"
  | "DAILY_AI_CAP_REACHED"
  | "STAFF_LOGIN"
  | "STAFF_PROVISIONED"
  | "STAFF_ROLE_UPDATED"
  | "STAFF_PASSWORD_ROTATED";

export interface AuditEvent {
  id: string;
  ts: string;
  actorType: AuditActorType;
  actorRef: string;
  role: Role;
  action: AuditAction;
  caseId?: string | null;
  modelTier: AiTier | "none";
  confidence?: number | null;
  inputHash?: string | null;
  outputSummary?: string | null;
  metadata?: Record<string, unknown>;
}

export interface ConnectorResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  latencyMs: number;
  name: string;
}

export type SyncStatus =
  | "idle"
  | "saved-offline"
  | "sending"
  | "sent"
  | "failed";

export interface ApiError {
  code: string;
  message_key: string;
  details?: Record<string, unknown>;
}

export type SimulateFailureMode =
  | "none"
  | "groq_fail"
  | "nvidia_fail"
  | "both_fail";

export interface TimelineEntry {
  status: CaseStatus;
  at: string;
  note?: string;
}

export interface SchemeMatch {
  id: string;
  name: string;
  eligible: boolean;
  mayBeEligibleLabel: string;
  criteriaMet: string[];
  criteriaMissing: string[];
  synthetic: true;
}

export interface CaseSummary {
  id: string;
  userId: string;
  maskedUserRef: string;
  consentId: string | null;
  personaRef: string;
  lang: Lang;
  status: CaseStatus;
  userQuery?: string | null;
  helperId?: string | null;
  assistedMode: boolean;
  profile: CashflowProfile | null;
  explanation: Explanation | null;
  schemes?: SchemeMatch[];
  referral: Referral | null;
  timeline: TimelineEntry[];
  aiTier?: AiTier | "none";
  confidence?: number | null;
  needsHuman: boolean;
  escalationReason?: string | null;
  slaDueAt: string;
  slaBreached: boolean;
  createdAt: string;
  updatedAt: string;
}
