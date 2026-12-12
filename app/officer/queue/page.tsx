"use client";

import React, { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronRight,
  Clock,
  Inbox,
  LayoutGrid,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  Table as TableIcon,
} from "lucide-react";
import type { CaseSummary } from "@/lib/contracts";
import { useAuth } from "@/components/auth/AuthProvider";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { DashboardFetchError, useOfficerQueue } from "@/lib/hooks/useDashboardData";
import type { OfficerSession } from "../_lib/auth";
import {
  ensureMaskedRef,
  formatBandLabel,
  formatShortDateTime,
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

const FILTER_OPTIONS: ReadonlyArray<{
  id: QueueFilter;
  label: string;
  description: string;
}> = [
  { id: "all", label: "All Cases", description: "All submitted and reviewed cases" },
  {
    id: "needs_human",
    label: "Needs Human",
    description: "Flagged for human officer review",
  },
  {
    id: "pending",
    label: "Pending (NEEDS_OFFICER)",
    description: "Awaiting officer decision",
  },
  { id: "approved", label: "Approved", description: "Approved referrals" },
  { id: "rejected", label: "Rejected", description: "Declined or deferred" },
  {
    id: "info_requested",
    label: "Info Requested",
    description: "Follow-up requested from borrower",
  },
  {
    id: "sla_overdue",
    label: "SLA Overdue",
    description: "Past 24h SLA deadline",
  },
];

const INITIAL_VISIBLE = 50;

const OfficerQueueTableRow = memo(function OfficerQueueTableRow({ c }: { c: CaseSummary }) {
  const hasScore =
    c.profile && c.profile.dataSufficient && c.profile.score !== null;

  return (
    <tr className="align-middle transition-colors hover:bg-brand-cream/60 [content-visibility:auto] [contain-intrinsic-size:auto_56px]">
      <td className="whitespace-nowrap px-4 py-3">
        <div className="font-mono text-xs font-bold text-brand-heading">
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
        {c.escalationReason && (
          <div className="mt-0.5 max-w-xs truncate text-xs text-brand-ink-muted">
            {c.escalationReason}
          </div>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <LangBadge lang={c.lang} />
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        {hasScore ? (
          <span className="font-bold text-brand-heading">
            {c.profile!.score}/100 ·{" "}
            <span className="text-status-warning">
              {formatBandLabel(c.profile!.band)}
            </span>
          </span>
        ) : (
          <span className="text-xs font-semibold text-status-warning">
            Insufficient Data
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
          className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-blue px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-blue-dark"
        >
          Review Case
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </td>
    </tr>
  );
});

const OfficerQueueCard = memo(function OfficerQueueCard({ c }: { c: CaseSummary }) {
  const hasScore =
    c.profile && c.profile.dataSufficient && c.profile.score !== null;

  return (
    <article
      role="listitem"
      className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm transition-colors hover:border-brand-blue/40 dark:border-sky-300/20 dark:hover:border-sky-300/40 [content-visibility:auto] [contain-intrinsic-size:auto_88px]"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left metadata */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-lg font-bold text-brand-heading">
              {c.maskedUserRef}
            </span>
            <span className="rounded bg-brand-muted px-2 py-0.5 font-mono text-xs text-brand-ink-muted">
              {c.id}
            </span>
            <span className="rounded bg-brand-cream px-2 py-0.5 text-xs font-semibold text-brand-ink">
              {c.personaRef.replace(/[_-]+/g, " ")}
            </span>
            <StatusPill status={c.status} />
            <LiveSlaBadge
              slaDueAt={c.slaDueAt}
              slaBreached={c.slaBreached}
              status={c.status}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LangBadge lang={c.lang} />
            <AssistedBadge
              assistedMode={c.assistedMode}
              helperId={c.helperId}
            />
            <ConfidenceBadge confidence={c.confidence} />
            <AiTierBadge tier={c.aiTier} />
          </div>

          {c.escalationReason && (
            <p className="text-sm text-brand-ink-muted">
              <span className="font-semibold text-brand-ink">
                Flag reason:
              </span>{" "}
              {c.escalationReason}
            </p>
          )}

          <p className="flex items-center gap-1.5 text-xs text-brand-ink-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Created {formatShortDateTime(c.createdAt)} · SLA Due{" "}
            {formatShortDateTime(c.slaDueAt)}
          </p>
        </div>

        {/* Right score + CTA */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-brand-blue/10 pt-3 dark:border-sky-300/15 lg:border-t-0 lg:pt-0">
          <div className="rounded-control border border-brand-blue/15 bg-brand-cream px-4 py-2.5 text-left dark:border-sky-300/20 lg:text-right">
            <div className="text-xs font-semibold uppercase tracking-wide text-brand-ink-muted">
              Readiness Score
            </div>
            {hasScore ? (
              <div className="text-lg font-bold text-brand-heading">
                {c.profile!.score}/100{" "}
                <span className="text-sm font-semibold text-status-warning">
                  · {formatBandLabel(c.profile!.band)}
                </span>
              </div>
            ) : (
              <div className="text-base font-bold text-status-warning">
                Insufficient Data
              </div>
            )}
          </div>

          <Link
            href={`/officer/cases/${encodeURIComponent(c.id)}`}
            className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-blue-dark"
            aria-label={`Review case ${c.id} for ${c.maskedUserRef}`}
          >
            Review Case
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
});

export default function OfficerQueuePage() {
  const router = useRouter();
  const auth = useAuth();
  const effectiveRole = auth.role ?? auth.profile?.role ?? null;

  useEffect(() => {
    if (!auth.loading && !auth.user) {
      router.replace("/officer/login?next=/officer/queue");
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

  const [filter, setFilter] = useState<QueueFilter>("all");
  const [sort, setSort] = useState<QueueSort>("priority");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 200);
  const deferredSearchQuery = useDeferredValue(debouncedSearchQuery);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  const {
    cases,
    counts,
    isLoading,
    isValidating,
    error: swrError,
    mutate: mutateQueue,
  } = useOfficerQueue(filter, sort, Boolean(session));

  const loading = (isLoading && cases.length === 0) || isValidating;

  const error = useMemo(() => {
    if (!swrError) return null;
    if (
      swrError instanceof DashboardFetchError &&
      (swrError.status === 401 || swrError.status === 403)
    ) {
      return `Access denied (${swrError.code}). Please sign in with an Officer or Admin account.`;
    }
    return swrError.message || "Unable to load officer review queue.";
  }, [swrError]);

  const loadQueue = useCallback(async () => {
    if (!session) return;
    await mutateQueue();
  }, [mutateQueue, session]);

  async function handleSignOut() {
    await auth.signOut();
    await mutateQueue(undefined, { revalidate: false });
  }

  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE);
  }, [filter, sort, deferredSearchQuery]);

  const visibleCases = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    if (!q) return cases;
    return cases.filter((c) => {
      return (
        c.id.toLowerCase().includes(q) ||
        c.maskedUserRef.toLowerCase().includes(q) ||
        c.personaRef.toLowerCase().includes(q) ||
        (c.escalationReason ?? "").toLowerCase().includes(q)
      );
    });
  }, [cases, deferredSearchQuery]);

  const paginatedCases = useMemo(
    () => visibleCases.slice(0, visibleCount),
    [visibleCases, visibleCount]
  );

  if (auth.loading || !auth.user) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink"
      >
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm dark:border-sky-300/20">
          <Loader2 className="h-5 w-5 animate-spin text-brand-heading" aria-hidden="true" />
          <p className="text-lg font-medium text-brand-heading">
            {auth.loading ? "Loading Referral Queue..." : "Redirecting to Officer Sign In..."}
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4 text-brand-ink">
        <div className="max-w-md space-y-4 rounded-card border border-red-300 bg-brand-surface p-6 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-status-danger" aria-hidden="true" />
          <h1 className="text-xl font-bold text-brand-heading">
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
              className="inline-flex min-h-touch items-center rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-semibold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
            >
              Borrower Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <OfficerShell
      session={session}
      activeNav="queue"
      usingFallback={false}
      onSignOut={() => void handleSignOut()}
    >
      <section aria-labelledby="queue-heading" className="space-y-5">
        {/* Top summary & controls */}
        <div className="flex flex-col gap-4 rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1
              id="queue-heading"
              className="text-2xl font-bold text-brand-heading"
            >
              Officer Referral Queue
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted">
              Escalated thin-file cases sorted by SLA urgency and confidence. All
              borrower identifiers are masked (
              <code className="rounded bg-brand-muted px-1">USR-XXXX</code>).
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
                placeholder="Search ID, USR, persona..."
                aria-label="Search queue cases"
                className="min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface py-2 pl-9 pr-3 text-sm text-brand-ink dark:border-sky-300/25 sm:w-56"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="queue-sort-select"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink"
              >
                <ArrowUpDown
                  className="h-4 w-4 text-brand-heading"
                  aria-hidden="true"
                />
                Sort by
              </label>
              <select
                id="queue-sort-select"
                value={sort}
                onChange={(e) => setSort(e.target.value as QueueSort)}
                className="min-h-touch rounded-control border border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-semibold text-brand-ink dark:border-sky-300/25"
              >
                <option value="priority">
                  Priority (Escalated &amp; SLA Breached First)
                </option>
                <option value="age">Age (Oldest Waiting First)</option>
              </select>
            </div>

            <div
              className="inline-flex rounded-control border border-brand-blue/25 bg-brand-surface p-0.5 dark:border-sky-300/25"
              role="group"
              aria-label="Queue layout view"
            >
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                className={`inline-flex min-h-touch items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === "cards"
                    ? "bg-brand-blue text-white"
                    : "text-brand-ink hover:bg-brand-muted"
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={`inline-flex min-h-touch items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === "table"
                    ? "bg-brand-blue text-white"
                    : "text-brand-ink hover:bg-brand-muted"
                }`}
              >
                <TableIcon className="h-4 w-4" aria-hidden="true" />
                Table
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadQueue()}
              disabled={loading}
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-semibold text-brand-heading transition-colors hover:bg-brand-muted disabled:opacity-50 dark:border-sky-300/25"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div
          role="tablist"
          aria-label="Queue status filters"
          className="flex flex-wrap gap-2"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const count = counts[opt.id] ?? 0;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={opt.description}
                onClick={() => setFilter(opt.id)}
                className={`inline-flex min-h-touch items-center gap-2 rounded-control border px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "border-brand-blue bg-brand-blue text-white shadow-sm"
                    : opt.id === "sla_overdue" && count > 0
                    ? "border-red-300 bg-status-danger-bg text-status-danger hover:opacity-90 dark:border-red-500/50"
                    : "border-brand-blue/20 bg-brand-surface text-brand-ink hover:bg-brand-muted dark:border-sky-300/20"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    active
                      ? "bg-brand-saffron text-brand-blue-dark"
                      : "bg-brand-muted text-brand-ink"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Error state */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-red-300 bg-status-danger-bg p-5 text-status-danger"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-6 w-6 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-bold">Could not load queue</h2>
                <p className="text-sm">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="min-h-touch rounded-control border border-red-400 bg-brand-surface px-4 py-2 text-sm font-bold text-status-danger hover:bg-brand-muted"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {isLoading && cases.length === 0 && (
          <div
            aria-busy="true"
            aria-label="Loading queue cases"
            className="space-y-3"
          >
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-card border border-brand-blue/15 bg-brand-surface/80 p-5 dark:border-sky-300/20"
              />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!(isLoading && cases.length === 0) && !error && visibleCases.length === 0 && (
          <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-10 text-center shadow-sm dark:border-sky-300/20">
            <Inbox
              className="mx-auto h-10 w-10 text-brand-ink-muted"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-xl font-bold text-brand-heading">
              No cases match this filter
            </h2>
            <p className="mt-1 text-sm text-brand-ink-muted">
              There are currently no cases under{" "}
              <span className="font-semibold">{filter}</span>
              {searchQuery ? ` matching "${searchQuery}"` : ""}.
            </p>
            {(filter !== "all" || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setSearchQuery("");
                }}
                className="mt-4 inline-flex min-h-touch items-center rounded-control bg-brand-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-blue-dark"
              >
                Show All Cases
              </button>
            )}
          </div>
        )}

        {/* Table View */}
        {!(isLoading && cases.length === 0) && !error && visibleCases.length > 0 && viewMode === "table" && (
          <div className="overflow-hidden rounded-card border border-brand-blue/15 bg-brand-surface shadow-sm dark:border-sky-300/20">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-brand-blue/15 bg-brand-cream text-xs font-bold uppercase tracking-wider text-brand-heading dark:border-sky-300/20">
                  <tr>
                    <th className="px-4 py-3">Case ID</th>
                    <th className="px-4 py-3">Persona</th>
                    <th className="px-4 py-3">Language</th>
                    <th className="px-4 py-3">Profile Score</th>
                    <th className="px-4 py-3">AI &amp; Confidence</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">SLA</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-blue/10 dark:divide-sky-300/15">
                  {paginatedCases.map((c) => (
                    <OfficerQueueTableRow key={c.id} c={c} />
                  ))}
                </tbody>
              </table>
            </div>
            {visibleCases.length > visibleCount && (
              <div className="flex items-center justify-between border-t border-brand-blue/15 bg-brand-cream px-4 py-3 text-xs dark:border-sky-300/20">
                <span className="font-semibold text-brand-ink-muted">
                  Showing {paginatedCases.length} of {visibleCases.length} cases
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + INITIAL_VISIBLE)}
                  className="min-h-touch rounded-control bg-brand-blue px-3.5 py-1.5 font-bold text-white transition-colors hover:bg-brand-blue-dark"
                >
                  Show {Math.min(INITIAL_VISIBLE, visibleCases.length - visibleCount)} more
                </button>
              </div>
            )}
          </div>
        )}

        {/* Card View */}
        {!(isLoading && cases.length === 0) && !error && visibleCases.length > 0 && viewMode === "cards" && (
          <div className="space-y-3">
            <div
              className="space-y-3"
              role="list"
              aria-label="Escalated review cases"
            >
              {paginatedCases.map((c) => (
                <OfficerQueueCard key={c.id} c={c} />
              ))}
            </div>
            {visibleCases.length > visibleCount && (
              <div className="flex items-center justify-between rounded-card border border-brand-blue/15 bg-brand-surface px-4 py-3 text-xs shadow-sm dark:border-sky-300/20">
                <span className="font-semibold text-brand-ink-muted">
                  Showing {paginatedCases.length} of {visibleCases.length} cases
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + INITIAL_VISIBLE)}
                  className="min-h-touch rounded-control bg-brand-blue px-4 py-2 font-bold text-white transition-colors hover:bg-brand-blue-dark"
                >
                  Show {Math.min(INITIAL_VISIBLE, visibleCases.length - visibleCount)} more
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </OfficerShell>
  );
}
