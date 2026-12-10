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

export const DEMO_LENDERS: readonly { id: string; name: string }[] = [
  { id: "lender-gramin-odisha", name: "Odisha Gramya Bank — Cuttack SME Desk" },
  { id: "lender-sbi-mudra", name: "SBI Micro-Enterprise Mudra Cell" },
  { id: "lender-svanidhi-ulb", name: "PM SVANidhi ULB Partner Desk" },
];

const DEMO_USER_STORAGE_KEY = "creditsetu_demo_user_id_v1";
const ASSISTED_STORAGE_KEY = "creditsetu_assisted_session_v1";

export function mapPersonaToDemoUserId(personaRef: string): string {
  switch (personaRef) {
    case "small-farmer":
    case "tailor-shopkeeper":
      return "user-demo-2";
    case "inconsistent-data":
    case "college-student":
      return "user-demo-3";
    default:
      return "user-demo-1";
  }
}

export function getActiveDemoUserId(): string {
  if (typeof window === "undefined") return "user-demo-1";
  const saved = window.localStorage.getItem(DEMO_USER_STORAGE_KEY)?.trim();
  return saved || "user-demo-1";
}

export function setActiveDemoUserId(userId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_USER_STORAGE_KEY, userId);
  if (typeof document !== "undefined") {
    const payload = encodeURIComponent(JSON.stringify({ userId, role: "user" }));
    document.cookie = `creditsetu_demo_session=${payload}; path=/; max-age=86400; SameSite=Lax`;
  }
}

export function getUserAuthHeaders(userId?: string): Record<string, string> {
  const effectiveUser = userId ?? getActiveDemoUserId();
  return {
    "x-demo-user": effectiveUser,
    "x-demo-role": "user",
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
    method?: "GET" | "POST";
    body?: unknown;
    userId?: string;
    idempotent?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...getUserAuthHeaders(options.userId),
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
    const userId = input.userId || getActiveDemoUserId();
    setActiveDemoUserId(userId);
    const data = await apiRequest<{
      consent: Consent;
      caseId: string;
      synthetic: true;
    }>("/api/consent", {
      method: "POST",
      userId,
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
    const userId = input.consent.userId || getActiveDemoUserId();
    const built = await apiRequest<{
      profile: CashflowProfile;
      schemes: SchemeMatch[];
      connectorLogs: ConnectorResult<unknown>[];
      caseStatus: string;
    }>("/api/profile/build", {
      method: "POST",
      userId,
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
      userId,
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
      userId,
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
    const userId = caseSummary.userId || getActiveDemoUserId();
    const created = await apiRequest<{
      referral: Referral;
      caseStatus: string;
    }>("/api/referrals", {
      method: "POST",
      userId,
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
      userId,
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
    const userId = getActiveDemoUserId();
    const res = await apiRequest<{
      withdrawn: boolean;
      consentId: string;
    }>("/api/consent/withdraw", {
      method: "POST",
      userId,
      idempotent: true,
      body: {
        consentId,
        ...(caseId ? { caseId } : {}),
      },
    });
    return { withdrawn: res.withdrawn };
  },

  async listCases() {
    const userId = getActiveDemoUserId();
    const data = await apiRequest<{ cases: CaseSummary[] }>("/api/cases", {
      method: "GET",
      userId,
    });
    return data.cases ?? [];
  },

  async getCase(caseId) {
    const userId = getActiveDemoUserId();
    return apiRequest<{ case: CaseSummary; consent: Consent | null }>(
      `/api/cases/${encodeURIComponent(caseId)}`,
      {
        method: "GET",
        userId,
      }
    );
  },

  async startAssist(input) {
    const userId = getActiveDemoUserId();
    const res = await apiRequest<{
      helperId: string;
      displayLabel: string;
      assistedMode: true;
      startedAt: string;
    }>("/api/assist/start", {
      method: "POST",
      userId,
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
    const userId = getActiveDemoUserId();
    await apiRequest<{ assistedMode: false; endedAt: string }>("/api/assist/end", {
      method: "POST",
      userId,
      idempotent: true,
      body: {
        helperId: input.helperId,
        ...(input.caseId ? { caseId: input.caseId } : {}),
      },
    });
  },
};
