"use client";

import React, { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileWarning,
  FolderKanban,
  HelpCircle,
  Inbox,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type { CaseSummary } from "@/lib/contracts";
import { useAuth } from "@/components/auth/AuthProvider";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { DashboardFetchError, useOfficerQueue } from "@/lib/hooks/useDashboardData";
import type { OfficerSession } from "../_lib/auth";
import {
  ensureMaskedRef,
  filterAndSortQueue,
  formatBandLabel,
  formatShortDateTime,
  isCaseSlaOverdue,
  type QueueFilter,
  type QueueSort,
} from "../_lib/utils";
import {
  AiTierBadge,
  AssistedBadge,
  ConfidenceBadge,
  LangBadge,
  LiveSlaBadge,
  StatusPill,
} from "../_components/Badges";
import { OfficerShell } from "../_components/OfficerShell";

const QUICK_FILTERS: ReadonlyArray<{
  id: QueueFilter;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "needs_human", label: "Needs Human" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "info_requested", label: "Info Requested" },
  { id: "sla_overdue", label: "SLA Overdue" },
];

const DEFAULT_ROW_WINDOW = 50;

const OfficerCaseRow = memo(function OfficerCaseRow({ c }: { c: CaseSummary }) {
  const hasScore =
    c.profile && c.profile.dataSufficient && c.profile.score !== null;

  return (
    <tr className="align-middle transition-colors hover:bg-brand-cream/60 dark:hover:bg-slate-800/60 [content-visibility:auto] [contain-intrinsic-size:auto_56px]">
      <td className="whitespace-nowrap px-4 py-3">
        <div className="font-mono text-xs font-bold text-brand-blue dark:text-sky-200">
          {c.id}
        </div>
        <div className="text-xs font-semibold text-brand-ink-muted dark:text-slate-400">
          {c.maskedUserRef}
        </div>
      </td>

      <td className="px-4 py-3">
        <div className="font-semibold text-brand-ink dark:text-slate-100">
          {c.personaRef.replace(/[_-]+/g, " ")}
        </div>
        {c.assistedMode && (
          <div className="mt-1">
            <AssistedBadge
              assistedMode={c.assistedMode}
              helperId={c.helperId}
            />
          </div>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-3">
        <LangBadge lang={c.lang} />
      </td>

      <td className="whitespace-nowrap px-4 py-3">
        {hasScore ? (
          <div>
            <span className="font-bold text-brand-blue dark:text-sky-200">
              {c.profile!.score}/100
            </span>{" "}
            <span className="text-xs font-semibold text-brand-saffron-dark dark:text-amber-300">
              · {formatBandLabel(c.profile!.band)}
            </span>
            {c.profile!.degraded && (
              <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-status-warning dark:bg-amber-900/50 dark:text-amber-200">
                Degraded
              </span>
            )}
          </div>
        ) : c.profile ? (
          <span className="text-xs font-semibold text-status-warning dark:text-amber-300">
            Insufficient Data
          </span>
        ) : (
          <span className="text-xs font-medium text-brand-ink-muted dark:text-slate-400">
            Profile Pending
          </span>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <ConfidenceBadge confidence={c.confidence} />
          <AiTierBadge tier={c.aiTier} />
        </div>
      </td>

      <td className="whitespace-nowrap px-4 py-3 text-xs text-brand-ink-muted dark:text-slate-400">
        {formatShortDateTime(c.createdAt)}
      </td>

      <td className="whitespace-nowrap px-4 py-3">
        <LiveSlaBadge
          slaDueAt={c.slaDueAt}
          slaBreached={c.slaBreached}
          status={c.status}
        />
      </td>

      <td className="whitespace-nowrap px-4 py-3">
        <StatusPill status={c.status} />
      </td>

      <td className="whitespace-nowrap px-4 py-3 text-right">
        <Link
          href={`/officer/cases/${encodeURIComponent(c.id)}`}
          className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-blue px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-blue-dark"
          aria-label={`View case ${c.id} for ${c.maskedUserRef}`}
        >
          View Case
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </td>
    </tr>
  );
});

export default function OfficerDashboardPage() {
  const router = useRouter();
  const auth = useAuth();
  const effectiveRole = auth.role ?? auth.profile?.role ?? null;

  useEffect(() => {
    if (!auth.loading && !auth.user) {
      router.replace("/officer/login?next=/officer/dashboard");
    }
  }, [auth.loading, auth.user, router]);

  const session: OfficerSession | null = useMemo(() => {
    if (!auth.user || (effectiveRole !== "officer" && effectiveRole !== "admin")) {
      return null;
    }
    return {
      userId: auth.user.uid,
      maskedRef:
        auth.profile?.maskedRef ??
        ensureMaskedRef(auth.user.uid, effectiveRole === "admin" ? "ADM" : "OFF"),
      email: auth.user.email ?? auth.profile?.email ?? "",
      role: effectiveRole,
      authMode: "firebase",
    };
  }, [auth.profile?.email, auth.profile?.maskedRef, auth.user, effectiveRole]);

  const {
    cases: allCases,
    counts,
    isLoading: loading,
    error: swrError,
    mutate: mutateQueue,
  } = useOfficerQueue("all", "priority", Boolean(session));

  const error = useMemo(() => {
    if (!swrError) return null;
    if (
      swrError instanceof DashboardFetchError &&
      (swrError.status === 401 || swrError.status === 403)
    ) {
      return `Access denied (${swrError.code}). Please sign in with an Officer or Admin account.`;
    }
    return swrError.message || "Unable to load Officer Overview data.";
  }, [swrError]);

  const [activeFilter, setActiveFilter] = useState<QueueFilter>("all");
  const [sort, setSort] = useState<QueueSort>("priority");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 200);
  const deferredSearchQuery = useDeferredValue(debouncedSearchQuery);
  const [visibleLimit, setVisibleLimit] = useState(DEFAULT_ROW_WINDOW);

  useEffect(() => {
    setVisibleLimit(DEFAULT_ROW_WINDOW);
  }, [activeFilter, sort, deferredSearchQuery]);

  const loadDashboard = useCallback(async () => {
    if (!session) return;
    await mutateQueue();
  }, [mutateQueue, session]);

  async function handleSignOut() {
    await auth.signOut();
    await mutateQueue(undefined, { revalidate: false });
  }

  const kpis = useMemo(() => {
    const totalReferrals = counts.all ?? allCases.length;
    const pendingReviews =
      counts.pending ??
      allCases.filter((c) => c.status === "NEEDS_OFFICER").length;
    const approvedCases =
      counts.approved ?? allCases.filter((c) => c.status === "APPROVED").length;
    const rejectedCases =
      counts.rejected ?? allCases.filter((c) => c.status === "REJECTED").length;
    const infoRequestedCases =
      counts.info_requested ??
      allCases.filter((c) => c.status === "INFO_REQUESTED").length;
    const slaOverdueCases =
      counts.sla_overdue ??
      allCases.filter((c) => isCaseSlaOverdue(c)).length;

    return {
      totalReferrals,
      pendingReviews,
      approvedCases,
      rejectedCases,
      infoRequestedCases,
      slaOverdueCases,
    };
  }, [allCases, counts]);

  const filteredCases = useMemo(() => {
    const base = filterAndSortQueue(allCases, activeFilter, sort);
    const q = deferredSearchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((c) => {
      return (
        c.id.toLowerCase().includes(q) ||
        c.maskedUserRef.toLowerCase().includes(q) ||
        c.personaRef.toLowerCase().includes(q) ||
        (c.escalationReason ?? "").toLowerCase().includes(q)
      );
    });
  }, [allCases, activeFilter, sort, deferredSearchQuery]);

  const displayedCases = useMemo(
    () => filteredCases.slice(0, visibleLimit),
    [filteredCases, visibleLimit]
  );

  if (auth.loading || !auth.user) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink dark:bg-slate-950 dark:text-slate-100"
      >
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Loader2
            className="h-5 w-5 animate-spin text-brand-blue dark:text-sky-200"
            aria-hidden="true"
          />
          <p className="text-lg font-medium text-brand-blue dark:text-sky-200">
            {auth.loading ? "Loading Officer Overview..." : "Redirecting to Officer Sign In..."}
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4 text-brand-ink dark:bg-slate-950 dark:text-slate-100">
        <div className="max-w-md space-y-4 rounded-card border border-red-300 bg-brand-surface p-6 text-center shadow-sm dark:border-red-500/40 dark:bg-slate-900">
          <ShieldAlert className="mx-auto h-10 w-10 text-status-danger" aria-hidden="true" />
          <h1 className="text-xl font-bold text-brand-blue dark:text-sky-200">
            Officer or Admin Role Required
          </h1>
          <p className="text-sm text-brand-ink-muted dark:text-slate-300">
            Your current account has role <code>{effectiveRole ?? "user"}</code>. Please sign in with an Officer or Compliance Admin account.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark dark:bg-brand-saffron dark:text-brand-blue-dark"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out &amp; Switch Account
            </button>
            <Link
              href="/dashboard"
              className="inline-flex min-h-touch items-center rounded-control border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
            >
              Borrower Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const kpiCards: ReadonlyArray<{
    id: string;
    label: string;
    value: number;
    filter: QueueFilter;
    hint: string;
    icon: React.ReactNode;
    accentClass: string;
  }> = [
    {
      id: "total",
      label: "Total Referrals",
      value: kpis.totalReferrals,
      filter: "all",
      hint: "All submitted & reviewed cases",
      icon: <FolderKanban className="h-5 w-5 text-brand-blue dark:text-sky-200" aria-hidden="true" />,
      accentClass: "border-slate-200 bg-brand-surface dark:border-slate-800 dark:bg-slate-900",
    },
    {
      id: "pending",
      label: "Pending Reviews",
      value: kpis.pendingReviews,
      filter: "pending",
      hint: "Status: NEEDS_OFFICER",
      icon: <Clock className="h-5 w-5 text-status-warning dark:text-amber-300" aria-hidden="true" />,
      accentClass: "border-amber-300 bg-brand-saffron-light/40 dark:border-amber-700/50 dark:bg-amber-950/30",
    },
    {
      id: "approved",
      label: "Approved Cases",
      value: kpis.approvedCases,
      filter: "approved",
      hint: "Referral cleared",
      icon: <CheckCircle2 className="h-5 w-5 text-status-success dark:text-emerald-400" aria-hidden="true" />,
      accentClass: "border-green-300 bg-status-success-bg/50 dark:border-emerald-700/50 dark:bg-emerald-950/30",
    },
    {
      id: "rejected",
      label: "Rejected Cases",
      value: kpis.rejectedCases,
      filter: "rejected",
      hint: "Declined or deferred",
      icon: <XCircle className="h-5 w-5 text-status-danger dark:text-red-400" aria-hidden="true" />,
      accentClass: "border-red-200 bg-status-danger-bg/40 dark:border-red-700/50 dark:bg-red-950/30",
    },
    {
      id: "info_requested",
      label: "Requiring Information",
      value: kpis.infoRequestedCases,
      filter: "info_requested",
      hint: "Status: INFO_REQUESTED",
      icon: <HelpCircle className="h-5 w-5 text-status-info dark:text-sky-400" aria-hidden="true" />,
      accentClass: "border-blue-200 bg-status-info-bg/40 dark:border-sky-700/50 dark:bg-sky-950/30",
    },
    {
      id: "sla_overdue",
      label: "SLA Overdue Cases",
      value: kpis.slaOverdueCases,
      filter: "sla_overdue",
      hint: "Past 24h SLA deadline",
      icon: <FileWarning className="h-5 w-5 text-status-danger dark:text-red-400" aria-hidden="true" />,
      accentClass:
        kpis.slaOverdueCases > 0
          ? "border-red-400 bg-status-danger-bg dark:border-red-500/60 dark:bg-red-950/50"
          : "border-slate-200 bg-brand-surface dark:border-slate-800 dark:bg-slate-900",
    },
  ];

  return (
    <OfficerShell
      session={session}
      activeNav="overview"
      usingFallback={false}
      onSignOut={() => void handleSignOut()}
    >
      <section aria-labelledby="officer-overview-heading" className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col gap-4 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1
              id="officer-overview-heading"
              className="text-2xl font-bold text-brand-blue dark:text-sky-200"
            >
              Officer Overview &amp; Referral Management
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted dark:text-slate-300">
              Real-time overview of escalated thin-file referrals, SLA health, and
              officer review status. Borrower identities remain masked (
              <code className="rounded bg-slate-100 px-1 dark:bg-slate-800 dark:text-slate-200">USR-XXXX</code>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading}
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-blue transition-colors hover:bg-brand-muted disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>

            <Link
              href="/officer/queue"
              data-testid="open-full-queue-btn"
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-dark dark:bg-brand-saffron dark:text-brand-blue-dark dark:hover:bg-brand-saffron-dark dark:focus-visible:bg-brand-saffron-dark"
            >
              Open Full Queue
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-red-300 bg-status-danger-bg p-5 text-status-danger dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold">
                  Unable to load officer overview
                </h2>
                <p className="text-sm">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="min-h-touch rounded-control border border-red-400 bg-white px-4 py-2 text-sm font-bold text-status-danger hover:bg-red-50 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-slate-800"
            >
              Retry
            </button>
          </div>
        )}

        {/* 6 Summary KPI Cards */}
        <div
          aria-label="Referral summary KPIs"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
        >
          {kpiCards.map((card) => {
            const isSelected = activeFilter === card.filter;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveFilter(card.filter)}
                className={`flex flex-col justify-between rounded-card border p-4 text-left shadow-sm transition-colors hover:border-brand-blue ${
                  card.accentClass
                } ${isSelected ? "ring-2 ring-brand-blue ring-offset-1 dark:ring-sky-400" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-brand-ink-muted dark:text-slate-300">
                    {card.label}
                  </span>
                  {card.icon}
                </div>
                <div className="mt-3 text-3xl font-bold text-brand-blue dark:text-sky-200">
                  {loading && allCases.length === 0 ? "—" : card.value}
                </div>
                <div className="mt-1 text-xs text-brand-ink-muted dark:text-slate-400">
                  {card.hint}
                </div>
              </button>
            );
          })}
        </div>

        {/* Referral Management Table Section */}
        <div className="space-y-4 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-brand-blue dark:text-sky-200">
                Referral Management Table
              </h2>
              <p className="text-xs text-brand-ink-muted dark:text-slate-400">
                Showing {filteredCases.length} of {allCases.length} referrals
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted dark:text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Case ID, USR, persona..."
                  aria-label="Search referrals"
                  className="min-h-touch w-full rounded-control border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-brand-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 sm:w-64"
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="dashboard-sort-select"
                  className="inline-flex items-center gap-1 text-xs font-bold uppercase text-brand-ink-muted dark:text-slate-300"
                >
                  <ArrowUpDown className="h-4 w-4 text-brand-blue dark:text-sky-200" aria-hidden="true" />
                  Sort
                </label>
                <select
                  id="dashboard-sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as QueueSort)}
                  className="min-h-touch rounded-control border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-brand-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="priority">Priority (SLA &amp; Escalated)</option>
                  <option value="age">Age (Oldest First)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Quick filter pills */}
          <div
            role="tablist"
            aria-label="Quick referral filters"
            className="flex flex-wrap gap-2"
          >
            {QUICK_FILTERS.map((pill) => {
              const active = activeFilter === pill.id;
              const pillCount = counts[pill.id] ?? 0;
              return (
                <button
                  key={pill.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(pill.id)}
                  className={`inline-flex min-h-touch items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                    active
                      ? "border-brand-blue bg-brand-blue text-white dark:border-brand-saffron dark:bg-brand-saffron dark:text-brand-blue-dark"
                      : pill.id === "sla_overdue" && pillCount > 0
                      ? "border-red-300 bg-status-danger-bg text-status-danger hover:bg-red-100 dark:border-red-500/50 dark:bg-red-950/50 dark:text-red-200"
                      : "border-slate-300 bg-brand-cream text-brand-ink hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      active
                        ? "bg-brand-saffron text-brand-blue-dark dark:bg-brand-blue dark:text-white"
                        : "bg-slate-200 text-brand-ink dark:bg-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {pillCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Loading skeleton */}
          {loading && allCases.length === 0 && (
            <div aria-busy="true" className="space-y-3 py-2">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-14 animate-pulse rounded-control bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && filteredCases.length === 0 && (
            <div className="rounded-control border border-slate-200 bg-brand-cream p-8 text-center dark:border-slate-800 dark:bg-slate-800/60">
              <Inbox
                className="mx-auto h-9 w-9 text-brand-ink-muted dark:text-slate-400"
                aria-hidden="true"
              />
              <h3 className="mt-2 text-lg font-bold text-brand-blue dark:text-sky-200">
                No matching referrals
              </h3>
              <p className="mt-1 text-sm text-brand-ink-muted dark:text-slate-300">
                No cases match filter{" "}
                <span className="font-semibold">{activeFilter}</span>
                {searchQuery ? ` and search "${searchQuery}"` : ""}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveFilter("all");
                  setSearchQuery("");
                }}
                className="mt-3 inline-flex min-h-touch items-center rounded-control bg-brand-blue px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-dark dark:bg-brand-saffron dark:text-brand-blue-dark"
              >
                Reset Filters
              </button>
            </div>
          )}

          {/* Data Table */}
          {filteredCases.length > 0 && (
            <div className="overflow-x-auto rounded-control border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-brand-cream text-xs font-bold uppercase tracking-wider text-brand-blue dark:border-slate-800 dark:bg-slate-800 dark:text-sky-200">
                  <tr>
                    <th className="px-4 py-3">Case ID</th>
                    <th className="px-4 py-3">User Category / Persona</th>
                    <th className="px-4 py-3">Language</th>
                    <th className="px-4 py-3">Profile Status</th>
                    <th className="px-4 py-3">AI Confidence %</th>
                    <th className="px-4 py-3">Submission Date</th>
                    <th className="px-4 py-3">SLA Countdown</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                  {displayedCases.map((c) => (
                    <OfficerCaseRow key={c.id} c={c} />
                  ))}
                </tbody>
              </table>
              {filteredCases.length > visibleLimit && (
                <div className="flex items-center justify-between border-t border-slate-200 bg-brand-cream px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/70">
                  <span className="font-semibold text-brand-ink-muted dark:text-slate-300">
                    Showing {displayedCases.length} of {filteredCases.length} referrals
                  </span>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + DEFAULT_ROW_WINDOW)}
                    className="min-h-touch rounded-control bg-brand-blue px-3.5 py-1.5 font-bold text-white hover:bg-brand-blue-dark"
                  >
                    Show {Math.min(DEFAULT_ROW_WINDOW, filteredCases.length - visibleLimit)} more
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </OfficerShell>
  );
}
