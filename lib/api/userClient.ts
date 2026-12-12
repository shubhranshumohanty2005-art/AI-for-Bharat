import type {
  ApiError,
  CaseSummary,
  CashflowProfile,
  ConnectorResult,
  Consent,
  ConsentScope,
  Explanation,
  Lang,
  Referral,
  SchemeMatch,
  SimulateFailureMode,
} from "@/lib/contracts";
import { isFirebaseClientConfigured } from "@/lib/firebase/errors";

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface AssistedSessionState {
  active: boolean;
  helperId: string;
  centreCode: string;
  startedAt: string;
}

export interface CreateConsentInput {
  userId: string;
  personaRef: string;
  scopes: ConsentScope[];
  lang: Lang;
  helperId?: string | null;
  userQuery?: string;
}

export interface BuildAndExplainResult {
  profile: CashflowProfile;
  explanation: Explanation;
  schemes: SchemeMatch[];
  connectorLogs?: ConnectorResult<unknown>[];
  caseSummary: CaseSummary;
}

export interface UserJourneyApi {
  createConsent: (input: CreateConsentInput) => Promise<{
    consent: Consent;
    caseId: string;
  }>;
  buildProfileAndExplain: (input: {
    caseId: string;
    consent: Consent;
    personaRef: string;
    lang: Lang;
    userQuery: string;
    helperId?: string | null;
    simulate?: SimulateFailureMode;
  }) => Promise<BuildAndExplainResult>;
  submitReferral: (input: {
    caseSummary: CaseSummary;
    lenderRef: string;
  }) => Promise<{ referral: Referral; caseSummary: CaseSummary }>;
  withdrawConsent: (input: {
    consentId: string;
    caseId?: string | null;
  }) => Promise<{ withdrawn: boolean }>;
  listCases: () => Promise<CaseSummary[]>;
  getCase?: (caseId: string) => Promise<{ case: CaseSummary; consent: Consent | null }>;
  startAssist?: (input: {
    helperId: string;
    centreCode: string;
    lang: Lang;
  }) => Promise<AssistedSessionState>;
  endAssist?: (input: { helperId: string; caseId?: string }) => Promise<void>;
}

export const PARTNER_LENDERS: readonly { id: string; name: string }[] = [
  { id: "lender-gramin-odisha", name: "Odisha Gramya Bank — Cuttack SME Desk" },
  { id: "lender-sbi-mudra", name: "SBI Micro-Enterprise Mudra Cell" },
  { id: "lender-svanidhi-ulb", name: "PM SVANidhi ULB Partner Desk" },
];

const ASSISTED_STORAGE_KEY = "creditsetu_assisted_session_v1";

/**
 * Returns Authorization header with the current Firebase ID token, or an empty
 * object when no user is signed in.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) {
    return {};
  }
  const { getCurrentIdToken } = await import("@/lib/firebase/client");
  const token = await getCurrentIdToken();
  if (!token) {
    return {};
  }
  return {
    Authorization: `Bearer ${token}`,
  };
}

export function loadAssistedSession(): AssistedSessionState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ASSISTED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AssistedSessionState;
    return parsed?.active ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAssistedSession(session: AssistedSessionState | null): void {
  if (typeof window === "undefined") return;
  if (!session || !session.active) {
    window.localStorage.removeItem(ASSISTED_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(ASSISTED_STORAGE_KEY, JSON.stringify(session));
}

export class UserApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly messageKey: string;

  constructor(message: string, status: number, code: string, messageKey: string) {
    super(message);
    this.name = "UserApiError";
    this.status = status;
    this.code = code;
    this.messageKey = messageKey;
  }
}

async function parseError(res: Response): Promise<UserApiError> {
  try {
    const body = (await res.json()) as Partial<ApiError>;
    return new UserApiError(
      body.message_key ?? body.code ?? `HTTP ${res.status}`,
      res.status,
      body.code ?? `HTTP_${res.status}`,
      body.message_key ?? "errors.generic"
    );
  } catch {
    return new UserApiError(
      `HTTP ${res.status}`,
      res.status,
      `HTTP_${res.status}`,
      "errors.generic"
    );
  }
}

async function apiRequest<T>(
  url: string,
  options: {
    method?: "GET" | "POST" | "PATCH";
    body?: unknown;
    idempotent?: boolean;
  } = {}
): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...authHeaders,
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.idempotent) {
    headers["Idempotency-Key"] = makeIdempotencyKey();
  }

  const res = await fetch(url, {
    method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    throw await parseError(res);
  }

  return (await res.json()) as T;
}

export const realUserClient: UserJourneyApi = {
  async createConsent(input) {
    const data = await apiRequest<{
      consent: Consent;
      caseId: string;
      synthetic: true;
    }>("/api/consent", {
      method: "POST",
      idempotent: true,
      body: {
        scopes: input.scopes,
        purpose: "Cash-flow readiness & scheme eligibility illustration",
        lang: input.lang,
        validDays: 90,
        ...(input.helperId ? { helperId: input.helperId } : {}),
        personaRef: input.personaRef,
        ...(input.userQuery ? { userQuery: input.userQuery } : {}),
      },
    });
    return { consent: data.consent, caseId: data.caseId };
  },

  async buildProfileAndExplain(input) {
    const built = await apiRequest<{
      profile: CashflowProfile;
      schemes: SchemeMatch[];
      connectorLogs: ConnectorResult<unknown>[];
      caseStatus: string;
    }>("/api/profile/build", {
      method: "POST",
      idempotent: true,
      body: {
        caseId: input.caseId,
        consentId: input.consent.id,
        personaRef: input.personaRef,
      },
    });

    const explained = await apiRequest<{
      explanation: Explanation;
      caseStatus: string;
      escalated: boolean;
    }>("/api/explain", {
      method: "POST",
      idempotent: true,
      body: {
        caseId: input.caseId,
        lang: input.lang,
        userQuery: input.userQuery,
        simulate: input.simulate ?? "none",
      },
    });

    const caseDetail = await apiRequest<{
      case: CaseSummary;
      consent: Consent | null;
    }>(`/api/cases/${encodeURIComponent(input.caseId)}`, {
      method: "GET",
    });

    const hydratedCase: CaseSummary = {
      ...caseDetail.case,
      schemes: built.schemes,
    };

    return {
      profile: built.profile,
      explanation: explained.explanation,
      schemes: built.schemes,
      connectorLogs: built.connectorLogs,
      caseSummary: hydratedCase,
    };
  },

  async submitReferral({ caseSummary, lenderRef }) {
    const created = await apiRequest<{
      referral: Referral;
      caseStatus: string;
    }>("/api/referrals", {
      method: "POST",
      idempotent: true,
      body: {
        caseId: caseSummary.id,
        lenderRef,
      },
    });

    const refreshed = await apiRequest<{
      case: CaseSummary;
      consent: Consent | null;
    }>(`/api/cases/${encodeURIComponent(caseSummary.id)}`, {
      method: "GET",
    });

    return {
      referral: created.referral,
      caseSummary: {
        ...refreshed.case,
        schemes: caseSummary.schemes,
      },
    };
  },

  async withdrawConsent({ consentId, caseId }) {
    const res = await apiRequest<{
      withdrawn: boolean;
      consentId: string;
    }>("/api/consent/withdraw", {
      method: "POST",
      idempotent: true,
      body: {
        consentId,
        ...(caseId ? { caseId } : {}),
      },
    });
    return { withdrawn: res.withdrawn };
  },

  async listCases() {
    const data = await apiRequest<{ cases: CaseSummary[] }>("/api/cases", {
      method: "GET",
    });
    return data.cases ?? [];
  },

  async getCase(caseId) {
    return apiRequest<{ case: CaseSummary; consent: Consent | null }>(
      `/api/cases/${encodeURIComponent(caseId)}`,
      {
        method: "GET",
      }
    );
  },

  async startAssist(input) {
    const res = await apiRequest<{
      helperId: string;
      displayLabel: string;
      assistedMode: true;
      startedAt: string;
    }>("/api/assist/start", {
      method: "POST",
      idempotent: true,
      body: {
        helperId: input.helperId,
        centreCode: input.centreCode,
        userConsentConfirmed: true,
        lang: input.lang,
      },
    });
    return {
      active: true,
      helperId: res.helperId,
      centreCode: input.centreCode,
      startedAt: res.startedAt,
    };
  },

  async endAssist(input) {
    await apiRequest<{ assistedMode: false; endedAt: string }>("/api/assist/end", {
      method: "POST",
      idempotent: true,
      body: {
        helperId: input.helperId,
        ...(input.caseId ? { caseId: input.caseId } : {}),
      },
    });
  },
};
