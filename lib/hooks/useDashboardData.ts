"use client";

import useSWR, { type SWRConfiguration } from "swr";
import type { ApiError, BureauScenario, CaseSummary } from "@/lib/contracts";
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

async function authFetcher<T>(url: string): Promise<T> {
  const token = await getCurrentIdToken();
  if (!token) {
    throw new DashboardFetchError(
      "Authentication required",
      401,
      "UNAUTHORIZED"
    );
  }

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as Partial<ApiError>;
      code = body.code ?? code;
      message = body.message_key ?? body.code ?? message;
    } catch {
      // Non-JSON error body
    }
    throw new DashboardFetchError(message, res.status, code);
  }

  return (await res.json()) as T;
}

const SHARED_SWR_OPTIONS: SWRConfiguration = {
  revalidateOnFocus: true,
  dedupingInterval: 5000,
  keepPreviousData: true,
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
