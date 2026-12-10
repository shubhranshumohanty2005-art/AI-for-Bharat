import type {
  ApiError,
  AuditEvent,
  CaseStatus,
  CaseSummary,
  ConnectorResult,
  Consent,
  Referral,
} from "@/lib/contracts";
import { buildAuthHeaders, type OfficerSession } from "./auth";
import {
  applyMockOfficerDecision,
  getMockAuditEvents,
  getMockCaseDetail,
  getMockQueue,
} from "./mockFallback";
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

function shouldUseMockFallback(status: number): boolean {
  return status === 405 || status === 501;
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
  session: OfficerSession | null
): Promise<QueueResponse> {
  const qs = new URLSearchParams({ filter, sort }).toString();
  try {
    const res = await fetch(`/api/officer/queue?${qs}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...buildAuthHeaders(session),
      },
      cache: "no-store",
    });

    if (res.ok) {
      const data = (await res.json()) as {
        cases: CaseSummary[];
        counts: Record<string, number>;
      };
      return {
        cases: data.cases ?? [],
        counts: data.counts ?? {},
        usingFallback: false,
      };
    }

    if (shouldUseMockFallback(res.status)) {
      const mock = getMockQueue(filter, sort);
      return { ...mock, usingFallback: true };
    }

    throw await parseErrorResponse(res);
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    const mock = getMockQueue(filter, sort);
    return { ...mock, usingFallback: true };
  }
}

export async function fetchCaseDetail(
  caseId: string,
  session: OfficerSession | null
): Promise<CaseDetailResponse> {
  try {
    const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...buildAuthHeaders(session),
      },
      cache: "no-store",
    });

    if (res.ok) {
      const data = (await res.json()) as {
        case: CaseSummary;
        consent: Consent | null;
        connectorLogs?: ConnectorResult<unknown>[];
        auditEvents?: AuditEvent[];
      };

      const fallbackLogs =
        data.connectorLogs ??
        (data.case.profile?.sourcesUsed ?? []).map((src) => ({
          ok: !data.case.profile?.degraded,
          name: src,
          latencyMs: 110,
        }));

      const fallbackAudit: AuditEvent[] =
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
              ? data.case.referral?.officerId ?? "OFF-1042"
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
        connectorLogs: fallbackLogs,
        auditEvents: fallbackAudit,
        usingFallback: false,
      };
    }

    if (shouldUseMockFallback(res.status)) {
      const mock = getMockCaseDetail(caseId);
      if (!mock) {
        throw new OfficerApiError("Case not found.", "NOT_FOUND", 404);
      }
      return { ...mock, usingFallback: true };
    }

    throw await parseErrorResponse(res);
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    const mock = getMockCaseDetail(caseId);
    if (!mock) {
      throw new OfficerApiError("Case not found.", "NOT_FOUND", 404);
    }
    return { ...mock, usingFallback: true };
  }
}

export async function submitOfficerDecision(
  payload: DecisionPayload,
  session: OfficerSession | null,
  idempotencyKey?: string
): Promise<DecisionResponse> {
  const key =
    idempotencyKey ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  try {
    const res = await fetch("/api/officer/decision", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Idempotency-Key": key,
        ...buildAuthHeaders(session),
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        caseId: string;
        status: CaseStatus;
        referral: Referral | null;
        decidedAt: string;
      };
      return { ...data, usingFallback: false };
    }

    if (shouldUseMockFallback(res.status)) {
      try {
        const mock = applyMockOfficerDecision({
          ...payload,
          officerRef: session?.maskedRef ?? "OFF-1042",
        });
        return { ...mock, usingFallback: true };
      } catch (mockErr) {
        const msg = mockErr instanceof Error ? mockErr.message : "FAILED";
        if (msg === "CONSENT_WITHDRAWN") {
          throw new OfficerApiError(
            "Consent has been withdrawn by the user. Decision blocked.",
            "CONSENT_WITHDRAWN",
            409
          );
        }
        throw new OfficerApiError("Case not found.", "NOT_FOUND", 404);
      }
    }

    throw await parseErrorResponse(res);
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    try {
      const mock = applyMockOfficerDecision({
        ...payload,
        officerRef: session?.maskedRef ?? "OFF-1042",
      });
      return { ...mock, usingFallback: true };
    } catch (mockErr) {
      const msg = mockErr instanceof Error ? mockErr.message : "FAILED";
      if (msg === "CONSENT_WITHDRAWN") {
        throw new OfficerApiError(
          "Consent has been withdrawn by the user. Decision blocked.",
          "CONSENT_WITHDRAWN",
          409
        );
      }
      throw new OfficerApiError("Failed to submit decision.", "NETWORK_ERROR", 500);
    }
  }
}

export async function fetchAdminAudit(
  params: AuditQueryParams,
  session: OfficerSession | null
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
    const res = await fetch(`/api/admin/audit?${sp.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...buildAuthHeaders(session),
      },
      cache: "no-store",
    });

    if (res.ok) {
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
    }

    if (shouldUseMockFallback(res.status)) {
      const mock = getMockAuditEvents(params);
      return { ...mock, usingFallback: true };
    }

    throw await parseErrorResponse(res);
  } catch (err) {
    if (err instanceof OfficerApiError) throw err;
    const mock = getMockAuditEvents(params);
    return { ...mock, usingFallback: true };
  }
}
