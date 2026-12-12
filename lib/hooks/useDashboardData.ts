"use client";

import useSWR, { type SWRConfiguration } from "swr";
import type { ApiError, AuditEvent, BureauScenario, CaseSummary } from "@/lib/contracts";
import type { OfficerQueueFilter, OfficerQueueSort } from "@/lib/db/store";
import { getCurrentIdToken } from "@/lib/firebase/client";

export class DashboardFetchError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "DashboardFetchError";
    this.status = status;
    this.code = code;
  }
}

export interface PersonaMonthlyStat {
  month: string;
  inflow: number;
  outflow: number;
  netSavings: number;
  counterpartyCount: number;
}

export interface PersonaStatsData {
  personaRef: string;
  occupation: string;
  category: string;
  monthsInActivity: number;
  monthlySeries: PersonaMonthlyStat[];
  billPayments: {
    totalBills: number;
    onTimeBills: number;
    categories: string[];
  };
  bureauScenario: BureauScenario;
  synthetic: true;
}

export interface OfficerQueueData {
  cases: CaseSummary[];
  counts: Record<string, number>;
}

export interface AdminOverviewData {
  metrics: {
    totalRegisteredUsers: number;
    totalOfficers: number;
    totalReferrals: number;
    pendingCases: number;
    completedAssessments: number;
    aiRequests: number;
    systemErrors: number;
  };
  users: Array<{
    id: string;
    maskedRef: string;
    preferredLang: string;
    personaRef: string | null;
    status: string;
    authProvider?: string;
    providers?: string[];
  }>;
  officers: Array<{
    id: string;
    maskedRef: string;
    preferredLang: string;
    assignedOrDecided: number;
    pendingQueueCount: number;
    slaBreachedCount: number;
  }>;
}

export interface HealthSnapshot {
  ok: boolean;
  env: string;
  db: { ok: boolean; mode: string };
  ai: {
    groqConfigured: boolean;
    nvidiaConfigured: boolean;
    circuitState: string;
    dailyCallsUsed: number;
    dailyCap: number;
  };
}

export interface AdminAuditQuery {
  actor?: string;
  action?: string;
  caseId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AdminAuditData {
  events: AuditEvent[];
  total: number;
  page: number;
  limit: number;
}

const FETCH_TIMEOUT_MS = 25_000;

async function fetchJsonWithAbort<T>(
  url: string,
  headers: Record<string, string>,
  externalSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...headers,
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      let code = `HTTP_${res.status}`;
      let message = `Request failed (${res.status})`;
      try {
        const body = (await res.json()) as Partial<ApiError> & { error?: string };
        code = body.code ?? code;
        message = body.message_key ?? body.error ?? body.code ?? message;
      } catch {
        // Non-JSON error body
      }
      throw new DashboardFetchError(message, res.status, code);
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function authFetcher<T>(url: string, signal?: unknown): Promise<T> {
  const token = await getCurrentIdToken();
  if (!token) {
    throw new DashboardFetchError(
      "Authentication required",
      401,
      "UNAUTHORIZED"
    );
  }

  const abortSignal =
    typeof AbortSignal !== "undefined" && signal instanceof AbortSignal
      ? signal
      : undefined;

  return fetchJsonWithAbort<T>(
    url,
    { Authorization: `Bearer ${token}` },
    abortSignal
  );
}

export async function publicFetcher<T>(url: string, signal?: unknown): Promise<T> {
  const abortSignal =
    typeof AbortSignal !== "undefined" && signal instanceof AbortSignal
      ? signal
      : undefined;

  return fetchJsonWithAbort<T>(url, {}, abortSignal);
}

const SHARED_SWR_OPTIONS: SWRConfiguration = {
  dedupingInterval: 30_000,
  revalidateOnFocus: false,
  revalidateIfStale: true,
  keepPreviousData: true,
  focusThrottleInterval: 60_000,
  errorRetryCount: 2,
  shouldRetryOnError: (err: unknown) => {
    if (
      err instanceof DashboardFetchError &&
      (err.status === 401 || err.status === 403 || err.status === 404)
    ) {
      return false;
    }
    return true;
  },
};

export function useBorrowerCases(enabled = true) {
  const swr = useSWR<{ cases: CaseSummary[] }, DashboardFetchError>(
    enabled ? "/api/cases" : null,
    authFetcher,
    SHARED_SWR_OPTIONS
  );

  return {
    cases: swr.data?.cases ?? [],
    data: swr.data,
    error: swr.error ?? null,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
  };
}

export function usePersonaStats(personaRef: string | null | undefined) {
  const key = personaRef
    ? `/api/persona-stats?ref=${encodeURIComponent(personaRef)}`
    : null;
  const swr = useSWR<PersonaStatsData, DashboardFetchError>(
    key,
    authFetcher,
    SHARED_SWR_OPTIONS
  );

  return {
    stats: swr.data ?? null,
    data: swr.data,
    error: swr.error ?? null,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
  };
}

export function useOfficerQueue(
  filter: OfficerQueueFilter = "all",
  sort: OfficerQueueSort = "priority",
  enabled = true
) {
  const qs = new URLSearchParams({ filter, sort }).toString();
  const swr = useSWR<OfficerQueueData, DashboardFetchError>(
    enabled ? `/api/officer/queue?${qs}` : null,
    authFetcher,
    SHARED_SWR_OPTIONS
  );

  return {
    cases: swr.data?.cases ?? [],
    counts: swr.data?.counts ?? {},
    data: swr.data,
    error: swr.error ?? null,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
  };
}

export function useAdminOverview(enabled = true) {
  const swr = useSWR<AdminOverviewData, DashboardFetchError>(
    enabled ? "/api/admin/overview" : null,
    authFetcher,
    SHARED_SWR_OPTIONS
  );

  return {
    overview: swr.data ?? null,
    data: swr.data,
    error: swr.error ?? null,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
  };
}

export function useDashboardHealth(enabled = true) {
  const swr = useSWR<HealthSnapshot, DashboardFetchError>(
    enabled ? "/api/health" : null,
    publicFetcher,
    SHARED_SWR_OPTIONS
  );

  return {
    health: swr.data ?? null,
    data: swr.data,
    error: swr.error ?? null,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
  };
}

export function useAdminAuditCount(enabled = true) {
  const swr = useSWR<AdminAuditData, DashboardFetchError>(
    enabled ? "/api/admin/audit?page=1&limit=1" : null,
    authFetcher,
    SHARED_SWR_OPTIONS
  );

  return {
    total: swr.data?.total ?? 0,
    data: swr.data,
    error: swr.error ?? null,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
  };
}

export function useAdminAudit(params: AdminAuditQuery, enabled = true) {
  const sp = new URLSearchParams();
  if (params.actor) sp.set("actor", params.actor);
  if (params.action) sp.set("action", params.action);
  if (params.caseId) sp.set("caseId", params.caseId);
  if (params.from) sp.set("from", params.from);
  if (params.to) sp.set("to", params.to);
  sp.set("page", String(params.page ?? 1));
  sp.set("limit", String(params.limit ?? 25));

  const swr = useSWR<AdminAuditData, DashboardFetchError>(
    enabled ? `/api/admin/audit?${sp.toString()}` : null,
    authFetcher,
    SHARED_SWR_OPTIONS
  );

  return {
    events: swr.data?.events ?? [],
    total: swr.data?.total ?? 0,
    page: swr.data?.page ?? (params.page ?? 1),
    limit: swr.data?.limit ?? (params.limit ?? 25),
    data: swr.data,
    error: swr.error ?? null,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
  };
}
