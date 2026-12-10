import type {
  ApiError,
  AuditEvent,
  CaseStatus,
  CaseSummary,
  ConnectorResult,
  Consent,
  Referral,
} from "@/lib/contracts";
import { getCurrentIdToken } from "@/lib/firebase/client";
import type { OfficerSession } from "./auth";
import type { QueueFilter, QueueSort } from "./utils";

export class OfficerApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    code: string,
    status: number,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "OfficerApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface QueueResponse {
  cases: CaseSummary[];
  counts: Record<string, number>;
  usingFallback: boolean;
}

export interface CaseDetailResponse {
  case: CaseSummary;
  consent: Consent | null;
  connectorLogs: ConnectorResult<unknown>[];
  auditEvents: AuditEvent[];
  usingFallback: boolean;
}

export interface DecisionPayload {
  caseId: string;
  decision: "APPROVED" | "REJECTED" | "INFO_REQUESTED";
  reason: string;
}

export interface DecisionResponse {
  caseId: string;
  status: CaseStatus;
  referral: Referral | null;
  decidedAt: string;
  usingFallback: boolean;
}

export interface AuditQueryParams {
  actor?: string;
  action?: string;
  caseId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AuditResponse {
  events: AuditEvent[];
  total: number;
  page: number;
  limit: number;
  usingFallback: boolean;
}

async function getOfficerAuthHeaders(): Promise<Record<string, string>> {
  const token = await getCurrentIdToken();
  if (!token) {
    throw new OfficerApiError(
      "Authentication required. Please sign in with an Officer or Admin account.",
      "UNAUTHORIZED",
      401
    );
  }
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function parseErrorResponse(res: Response): Promise<OfficerApiError> {
  try {
    const body = (await res.json()) as Partial<ApiError> & { error?: string };
    const code = body.code ?? `HTTP_${res.status}`;
    const message =
      body.message_key ?? body.error ?? `Request failed with status ${res.status}`;
    return new OfficerApiError(message, code, res.status, body.details);
  } catch {
    return new OfficerApiError(
      `Request failed with status ${res.status}`,
      `HTTP_${res.status}`,
      res.status
    );
  }
}

export async function fetchOfficerQueue(
  filter: QueueFilter,
  sort: QueueSort,
  _session?: OfficerSession | null
): Promise<QueueResponse> {
  const qs = new URLSearchParams({ filter, sort }).toString();
  try {
    const authHeaders = await getOfficerAuthHeaders();
    const res = await fetch(`/api/officer/queue?${qs}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...authHeaders,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    const data = (await res.json()) as {
      cases: CaseSummary[];
      counts: Record<string, number>;
    };
    return {
      cases: data.cases ?? [],
      counts: data.counts ?? {},
      usingFallback: false,
    };
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    throw new OfficerApiError(
      err instanceof Error ? err.message : "Failed to load officer review queue.",
      "NETWORK_ERROR",
      503
    );
  }
}

export async function fetchCaseDetail(
  caseId: string,
  _session?: OfficerSession | null
): Promise<CaseDetailResponse> {
  try {
    const authHeaders = await getOfficerAuthHeaders();
    const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...authHeaders,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    const data = (await res.json()) as {
      case: CaseSummary;
      consent: Consent | null;
      connectorLogs?: ConnectorResult<unknown>[];
      auditEvents?: AuditEvent[];
    };

    const derivedLogs: ConnectorResult<unknown>[] =
      data.connectorLogs ??
      (data.case.profile?.sourcesUsed ?? []).map((src) => ({
        ok: !data.case.profile?.degraded,
        name: src,
        latencyMs: 110,
      }));

    const derivedAudit: AuditEvent[] =
      data.auditEvents ??
      data.case.timeline.map((entry, idx) => ({
        id: `tl-${idx}`,
        ts: entry.at,
        actorType:
          entry.status === "APPROVED" ||
          entry.status === "REJECTED" ||
          entry.status === "INFO_REQUESTED"
            ? "officer"
            : "system",
        actorRef:
          entry.status === "APPROVED" ||
          entry.status === "REJECTED" ||
          entry.status === "INFO_REQUESTED"
            ? data.case.referral?.officerId ?? "OFF-PORTAL"
            : "SYS-CORE",
        role:
          entry.status === "APPROVED" ||
          entry.status === "REJECTED" ||
          entry.status === "INFO_REQUESTED"
            ? "officer"
            : "user",
        action:
          entry.status === "APPROVED"
            ? "OFFICER_APPROVED"
            : entry.status === "REJECTED"
              ? "OFFICER_REJECTED"
              : entry.status === "INFO_REQUESTED"
                ? "OFFICER_INFO_REQUESTED"
                : entry.status === "WITHDRAWN"
                  ? "CONSENT_WITHDRAWN"
                  : entry.status === "PROFILE_BUILT"
                    ? "PROFILE_BUILT"
                    : entry.status === "EXPLAINED"
                      ? "AI_EXPLANATION"
                      : "CONSENT_GIVEN",
        caseId: data.case.id,
        modelTier: data.case.aiTier ?? "none",
        confidence: data.case.confidence ?? null,
        outputSummary: entry.note ?? `Case transitioned to ${entry.status}`,
      }));

    return {
      case: data.case,
      consent: data.consent ?? null,
      connectorLogs: derivedLogs,
      auditEvents: derivedAudit,
      usingFallback: false,
    };
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    throw new OfficerApiError(
      err instanceof Error ? err.message : "Failed to load case details.",
      "NETWORK_ERROR",
      503
    );
  }
}

export async function submitOfficerDecision(
  payload: DecisionPayload,
  _session?: OfficerSession | null,
  idempotencyKey?: string
): Promise<DecisionResponse> {
  const key =
    idempotencyKey ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  try {
    const authHeaders = await getOfficerAuthHeaders();
    const res = await fetch("/api/officer/decision", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Idempotency-Key": key,
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    const data = (await res.json()) as {
      caseId: string;
      status: CaseStatus;
      referral: Referral | null;
      decidedAt: string;
    };
    return { ...data, usingFallback: false };
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    throw new OfficerApiError(
      err instanceof Error ? err.message : "Failed to submit officer decision.",
      "NETWORK_ERROR",
      503
    );
  }
}

export async function fetchAdminAudit(
  params: AuditQueryParams,
  _session?: OfficerSession | null
): Promise<AuditResponse> {
  const sp = new URLSearchParams();
  if (params.actor) sp.set("actor", params.actor);
  if (params.action) sp.set("action", params.action);
  if (params.caseId) sp.set("caseId", params.caseId);
  if (params.from) sp.set("from", params.from);
  if (params.to) sp.set("to", params.to);
  sp.set("page", String(params.page ?? 1));
  sp.set("limit", String(params.limit ?? 25));

  try {
    const authHeaders = await getOfficerAuthHeaders();
    const res = await fetch(`/api/admin/audit?${sp.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...authHeaders,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      throw await parseErrorResponse(res);
    }

    const data = (await res.json()) as {
      events: AuditEvent[];
      total: number;
      page: number;
      limit: number;
    };
    return {
      events: data.events ?? [],
      total: data.total ?? 0,
      page: data.page ?? (params.page ?? 1),
      limit: data.limit ?? (params.limit ?? 25),
      usingFallback: false,
    };
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    throw new OfficerApiError(
      err instanceof Error ? err.message : "Failed to load audit log.",
      "NETWORK_ERROR",
      503
    );
  }
}
