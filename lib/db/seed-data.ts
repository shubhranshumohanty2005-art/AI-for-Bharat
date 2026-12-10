import type {
  AuditEvent,
  CaseStatus,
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

export interface SeedUser {
  id: string;
  role: Role;
  maskedRef: string;
  preferredLang: Lang;
  personaRef: string | null;
  fullName?: string | null;
  mobile?: string | null;
  userCategory?: string | null;
  email?: string | null;
  authProvider?: string;
  providers?: string[];
  emailVerified?: boolean;
  status?: "ACTIVE" | "SUSPENDED";
  createdAt?: string;
  updatedAt?: string;
}

export interface SeedHelper {
  id: string;
  displayLabel: string;
  centreCode: string;
  active: boolean;
  createdAt?: string;
}

export interface SeedConsent extends Consent {
  dataTypes: string[];
  fiTypes: string[];
  withdrawnAt: string | null;
  createdAt: string;
}

export interface SeedProfile {
  id: string;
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
  synthetic: true;
  expiresAt: string;
  builtAt: string;
}

export interface SeedCase {
  id: string;
  userId: string;
  maskedUserRef?: string;
  consentId: string | null;
  profileId: string | null;
  personaRef: string;
  lang: Lang;
  status: CaseStatus;
  userQuery: string | null;
  helperId: string | null;
  assistedMode: boolean;
  explanation: Explanation | null;
  aiTier: "groq" | "nvidia" | "template" | "none";
  confidence: number | null;
  needsHuman: boolean;
  escalationReason: string | null;
  timeline: TimelineEntry[];
  slaDueAt: string;
  slaBreached: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SeedReferral extends Referral {
  userId?: string;
  createdAt: string;
}

export interface SeedOfficerAction {
  id: string;
  caseId: string;
  referralId: string | null;
  officerId: string;
  decision: "APPROVED" | "REJECTED" | "INFO_REQUESTED";
  reason: string;
  createdAt: string;
}

export interface SeedDataset {
  users: SeedUser[];
  helpers: SeedHelper[];
  consents: SeedConsent[];
  profiles: SeedProfile[];
  cases: SeedCase[];
  referrals: SeedReferral[];
  officerActions: SeedOfficerAction[];
  auditLogs: AuditEvent[];
}

export const PRODUCTION_REFERENCE_HELPERS: readonly SeedHelper[] = [
  {
    id: "CSC-OD-104",
    displayLabel: "CSC Sakhi Kendra — Cuttack #104",
    centreCode: "OD-CTC-104",
    active: true,
  },
  {
    id: "CSC-UP-209",
    displayLabel: "CSC Gramin Kendra — Varanasi #209",
    centreCode: "UP-VNS-209",
    active: true,
  },
] as const;
