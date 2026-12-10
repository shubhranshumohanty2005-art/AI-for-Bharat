"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { fetchOfficerQueue, OfficerApiError } from "../_lib/api";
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
import { OfficerLoginCard } from "../_components/OfficerLoginCard";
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

export default function OfficerDashboardPage() {
  const auth = useAuth();
  const effectiveRole = auth.role ?? auth.profile?.role ?? null;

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

  const [allCases, setAllCases] = useState<CaseSummary[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<QueueFilter>("all");
  const [sort, setSort] = useState<QueueSort>("priority");
  const [searchQuery, setSearchQuery] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOfficerQueue("all", "priority");
      setAllCases(res.cases);
      setCounts(res.counts);
    } catch (err) {
      if (
        err instanceof OfficerApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        setError(
          `Access denied (${err.code}). Please sign in with an Officer or Admin account.`
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load Officer Overview data."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      void loadDashboard();
    }
  }, [session, loadDashboard]);

  async function handleSignOut() {
    await auth.signOut();
    setAllCases([]);
    setCounts({});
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
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((c) => {
      return (
        c.id.toLowerCase().includes(q) ||
        c.maskedUserRef.toLowerCase().includes(q) ||
        c.personaRef.toLowerCase().includes(q) ||
        (c.escalationReason ?? "").toLowerCase().includes(q)
      );
    });
  }, [allCases, activeFilter, sort, searchQuery]);

  if (auth.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink">
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-brand-blue" aria-hidden="true" />
          <p className="text-lg font-medium text-brand-blue">
            Loading Officer Overview...
          </p>
        </div>
      </div>
    );
  }

  if (!auth.user) {
    return <OfficerLoginCard onSignedIn={() => {}} />;
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4 text-brand-ink">
        <div className="max-w-md space-y-4 rounded-card border border-red-300 bg-brand-surface p-6 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-status-danger" aria-hidden="true" />
          <h1 className="text-xl font-bold text-brand-blue">
            Officer or Admin Role Required
          </h1>
          <p className="text-sm text-brand-ink-muted">
            Your current account has role <code>{effectiveRole ?? "user"}</code>. Please sign in with an Officer or Compliance Admin account.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out &amp; Switch Account
            </button>
            <Link
              href="/dashboard"
              className="inline-flex min-h-touch items-center rounded-control border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-brand-muted"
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
      icon: <FolderKanban className="h-5 w-5 text-brand-blue" aria-hidden="true" />,
      accentClass: "border-slate-200 bg-brand-surface",
    },
    {
      id: "pending",
      label: "Pending Reviews",
      value: kpis.pendingReviews,
      filter: "pending",
      hint: "Status: NEEDS_OFFICER",
      icon: <Clock className="h-5 w-5 text-status-warning" aria-hidden="true" />,
      accentClass: "border-amber-300 bg-brand-saffron-light/40",
    },
    {
      id: "approved",
      label: "Approved Cases",
      value: kpis.approvedCases,
      filter: "approved",
      hint: "Referral cleared",
      icon: <CheckCircle2 className="h-5 w-5 text-status-success" aria-hidden="true" />,
      accentClass: "border-green-300 bg-status-success-bg/50",
    },
    {
      id: "rejected",
      label: "Rejected Cases",
      value: kpis.rejectedCases,
      filter: "rejected",
      hint: "Declined or deferred",
      icon: <XCircle className="h-5 w-5 text-status-danger" aria-hidden="true" />,
      accentClass: "border-red-200 bg-status-danger-bg/40",
    },
    {
      id: "info_requested",
      label: "Requiring Information",
      value: kpis.infoRequestedCases,
      filter: "info_requested",
      hint: "Status: INFO_REQUESTED",
      icon: <HelpCircle className="h-5 w-5 text-status-info" aria-hidden="true" />,
      accentClass: "border-blue-200 bg-status-info-bg/40",
    },
    {
      id: "sla_overdue",
      label: "SLA Overdue Cases",
      value: kpis.slaOverdueCases,
      filter: "sla_overdue",
      hint: "Past 24h SLA deadline",
      icon: <FileWarning className="h-5 w-5 text-status-danger" aria-hidden="true" />,
      accentClass:
        kpis.slaOverdueCases > 0
          ? "border-red-400 bg-status-danger-bg"
          : "border-slate-200 bg-brand-surface",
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
        <div className="flex flex-col gap-4 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1
              id="officer-overview-heading"
              className="text-2xl font-bold text-brand-blue"
            >
              Officer Overview &amp; Referral Management
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted">
              Real-time overview of escalated thin-file referrals, SLA health, and
              officer review status. Borrower identities remain masked (
              <code className="rounded bg-slate-100 px-1">USR-XXXX</code>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading}
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-blue transition hover:bg-brand-muted disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>

            <Link
              href="/officer/queue"
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-blue-dark"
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
            className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-red-300 bg-status-danger-bg p-5 text-status-danger"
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
              className="min-h-touch rounded-control border border-red-400 bg-white px-4 py-2 text-sm font-bold text-status-danger hover:bg-red-50"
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
                className={`flex flex-col justify-between rounded-card border p-4 text-left shadow-sm transition hover:border-brand-blue ${
                  card.accentClass
                } ${isSelected ? "ring-2 ring-brand-blue ring-offset-1" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-brand-ink-muted">
                    {card.label}
                  </span>
                  {card.icon}
                </div>
                <div className="mt-3 text-3xl font-bold text-brand-blue">
                  {loading && allCases.length === 0 ? "—" : card.value}
                </div>
                <div className="mt-1 text-xs text-brand-ink-muted">
                  {card.hint}
                </div>
              </button>
            );
          })}
        </div>

        {/* Referral Management Table Section */}
        <div className="space-y-4 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-brand-blue">
                Referral Management Table
              </h2>
              <p className="text-xs text-brand-ink-muted">
                Showing {filteredCases.length} of {allCases.length} referrals
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Case ID, USR, persona..."
                  aria-label="Search referrals"
                  className="min-h-touch w-full rounded-control border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-brand-ink sm:w-64"
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="dashboard-sort-select"
                  className="inline-flex items-center gap-1 text-xs font-bold uppercase text-brand-ink-muted"
                >
                  <ArrowUpDown className="h-4 w-4 text-brand-blue" aria-hidden="true" />
                  Sort
                </label>
                <select
                  id="dashboard-sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as QueueSort)}
                  className="min-h-touch rounded-control border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-brand-ink"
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
                  className={`inline-flex min-h-touch items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                    active
                      ? "border-brand-blue bg-brand-blue text-white"
                      : pill.id === "sla_overdue" && pillCount > 0
                      ? "border-red-300 bg-status-danger-bg text-status-danger hover:bg-red-100"
                      : "border-slate-300 bg-brand-cream text-brand-ink hover:bg-brand-muted"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      active
                        ? "bg-brand-saffron text-brand-blue-dark"
                        : "bg-slate-200 text-brand-ink"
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
                  className="h-14 animate-pulse rounded-control bg-slate-100"
                />
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && filteredCases.length === 0 && (
            <div className="rounded-control border border-slate-200 bg-brand-cream p-8 text-center">
              <Inbox
                className="mx-auto h-9 w-9 text-brand-ink-muted"
                aria-hidden="true"
              />
              <h3 className="mt-2 text-lg font-bold text-brand-blue">
                No matching referrals
              </h3>
              <p className="mt-1 text-sm text-brand-ink-muted">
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
                className="mt-3 inline-flex min-h-touch items-center rounded-control bg-brand-blue px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-dark"
              >
                Reset Filters
              </button>
            </div>
          )}

          {/* Data Table */}
          {filteredCases.length > 0 && (
            <div className="overflow-x-auto rounded-control border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-brand-cream text-xs font-bold uppercase tracking-wider text-brand-blue">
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
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredCases.map((c) => {
                    const hasScore =
                      c.profile &&
                      c.profile.dataSufficient &&
                      c.profile.score !== null;

                    return (
                      <tr
                        key={c.id}
                        className="align-middle transition hover:bg-brand-cream/60"
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="font-mono text-xs font-bold text-brand-blue">
                            {c.id}
                          </div>
                          <div className="text-xs font-semibold text-brand-ink-muted">
                            {c.maskedUserRef}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="font-semibold text-brand-ink">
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
                              <span className="font-bold text-brand-blue">
                                {c.profile!.score}/100
                              </span>{" "}
                              <span className="text-xs font-semibold text-brand-saffron-dark">
                                · {formatBandLabel(c.profile!.band)}
                              </span>
                              {c.profile!.degraded && (
                                <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-status-warning">
                                  Degraded
                                </span>
                              )}
                            </div>
                          ) : c.profile ? (
                            <span className="text-xs font-semibold text-status-warning">
                              Insufficient Data
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-brand-ink-muted">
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

                        <td className="whitespace-nowrap px-4 py-3 text-xs text-brand-ink-muted">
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
                            className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-blue px-3.5 py-2 text-xs font-bold text-white transition hover:bg-brand-blue-dark"
                            aria-label={`View case ${c.id} for ${c.maskedUserRef}`}
                          >
                            View Case
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </OfficerShell>
  );
}
