"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Loader2,
  Lock,
  LogOut,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { AuditEvent } from "@/lib/contracts";
import { useAuth } from "@/components/auth/AuthProvider";
import { fetchAdminAudit, OfficerApiError } from "../_lib/api";
import type { OfficerSession } from "../_lib/auth";
import {
  ALL_AUDIT_ACTIONS,
  ensureMaskedRef,
  formatMaskedMetadataSummary,
  formatShortDateTime,
  generateMaskedAuditCsv,
} from "../_lib/utils";
import { AiTierBadge, ConfidenceBadge } from "../_components/Badges";
import { OfficerShell } from "../_components/OfficerShell";

const PAGE_LIMIT = 25;

export default function AdminAuditPage() {
  const router = useRouter();
  const pathname = usePathname();
  const auth = useAuth();
  const effectiveRole = auth.role ?? auth.profile?.role ?? null;

  useEffect(() => {
    if (!auth.loading && !auth.user) {
      const target = pathname && pathname.startsWith("/") ? pathname : "/admin/audit";
      router.replace(`/officer/login?role=admin&next=${encodeURIComponent(target)}`);
    }
  }, [auth.loading, auth.user, pathname, router]);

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

  // Filter inputs
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [caseId, setCaseId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Applied filter state + pagination
  const [appliedFilters, setAppliedFilters] = useState({
    actor: "",
    action: "",
    caseId: "",
    from: "",
    to: "",
  });
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    if (!session || session.role !== "admin") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAudit({
        actor: appliedFilters.actor,
        action: appliedFilters.action,
        caseId: appliedFilters.caseId,
        from: appliedFilters.from,
        to: appliedFilters.to,
        page,
        limit: PAGE_LIMIT,
      });
      setEvents(res.events);
      setTotal(res.total);
    } catch (err) {
      if (err instanceof OfficerApiError) {
        setError(`${err.code}: ${err.message}`);
      } else {
        setError(
          err instanceof Error ? err.message : "Failed to load audit log."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page, session]);

  useEffect(() => {
    if (session && session.role === "admin") {
      void loadAudit();
    }
  }, [session, loadAudit]);

  function handleApplyFilters(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedFilters({
      actor: actor.trim(),
      action: action.trim(),
      caseId: caseId.trim(),
      from: fromDate,
      to: toDate,
    });
  }

  function handleResetFilters() {
    setActor("");
    setAction("");
    setCaseId("");
    setFromDate("");
    setToDate("");
    setPage(1);
    setAppliedFilters({
      actor: "",
      action: "",
      caseId: "",
      from: "",
      to: "",
    });
  }

  function handleExportCsv() {
    const csv = generateMaskedAuditCsv(events);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `creditsetu-masked-audit-page-${page}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleSignOut() {
    await auth.signOut();
    setEvents([]);
    setTotal(0);
  }

  if (auth.loading || !auth.user) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink"
      >
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm dark:border-sky-300/20">
          <Loader2 className="h-5 w-5 animate-spin text-brand-heading" aria-hidden="true" />
          <p className="text-lg font-medium text-brand-heading">
            {auth.loading ? "Loading Audit Console..." : "Redirecting to Admin Sign In..."}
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
            Admin Role Required
          </h1>
          <p className="text-sm text-brand-ink-muted">
            Your current account has role <code>{effectiveRole ?? "user"}</code>. Please sign in with a Compliance Admin account.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out &amp; Switch Account
          </button>
        </div>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <OfficerShell
      session={session}
      activeNav="audit"
      usingFallback={false}
      onSignOut={() => void handleSignOut()}
    >
      <section aria-labelledby="audit-heading" className="space-y-5">
        {/* Header card */}
        <div className="flex flex-col gap-4 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-blue/25 bg-brand-blue/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-heading dark:border-sky-300/30 dark:bg-sky-400/10">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Append-Only Immutable Audit Log (Masked)
            </div>
            <h1
              id="audit-heading"
              className="mt-2 text-2xl font-bold text-brand-heading"
            >
              Compliance &amp; System Audit Trail
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted">
              Read-only ledger enforced by database{" "}
              <code className="rounded bg-brand-muted px-1">
                BEFORE UPDATE OR DELETE
              </code>{" "}
              guards. All actor references and metadata are PII-masked.
            </p>
          </div>

          {session.role === "admin" && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={events.length === 0}
              className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-sm font-bold text-brand-blue-dark shadow-sm transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Masked CSV
            </button>
          )}
        </div>

        {/* Role guard notice if logged in as officer */}
        {session.role !== "admin" ? (
          <div
            role="alert"
            className="rounded-card border-2 border-amber-400 bg-brand-saffron-light p-6 text-brand-ink shadow-sm"
          >
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
              <div className="space-y-2">
                <h2 className="text-lg font-bold">
                  Admin Role Required for Full Audit Log
                </h2>
                <p className="text-sm">
                  You are currently signed in as{" "}
                  <strong>{session.maskedRef}</strong> (<code>{session.role}</code>).
                  Per security policy, <code className="font-mono">/api/admin/audit</code>{" "}
                  is restricted to the <code>admin</code> role.
                </p>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out &amp; Switch to Admin
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Filter Form */}
            <form
              onSubmit={handleApplyFilters}
              aria-label="Audit log filters"
              className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label
                    htmlFor="audit-filter-actor"
                    className="block text-xs font-bold uppercase text-brand-ink-muted"
                  >
                    Actor Ref
                  </label>
                  <input
                    id="audit-filter-actor"
                    type="text"
                    value={actor}
                    onChange={(e) => setActor(e.target.value)}
                    placeholder="e.g. OFF-1042 or USR-"
                    className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm text-brand-ink dark:border-sky-300/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="audit-filter-action"
                    className="block text-xs font-bold uppercase text-brand-ink-muted"
                  >
                    Action Type
                  </label>
                  <select
                    id="audit-filter-action"
                    value={action}
                    onChange={(e) => setAction(e.target.value)}
                    className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm text-brand-ink dark:border-sky-300/25"
                  >
                    <option value="">All Actions</option>
                    {ALL_AUDIT_ACTIONS.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="audit-filter-case"
                    className="block text-xs font-bold uppercase text-brand-ink-muted"
                  >
                    Case ID
                  </label>
                  <input
                    id="audit-filter-case"
                    type="text"
                    value={caseId}
                    onChange={(e) => setCaseId(e.target.value)}
                    placeholder="e.g. case-101"
                    className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm text-brand-ink dark:border-sky-300/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="audit-filter-from"
                    className="block text-xs font-bold uppercase text-brand-ink-muted"
                  >
                    From Date
                  </label>
                  <input
                    id="audit-filter-from"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm text-brand-ink dark:border-sky-300/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="audit-filter-to"
                    className="block text-xs font-bold uppercase text-brand-ink-muted"
                  >
                    To Date
                  </label>
                  <input
                    id="audit-filter-to"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm text-brand-ink dark:border-sky-300/25"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-muted dark:border-sky-300/25"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-blue px-5 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark"
                >
                  <Filter className="h-4 w-4" aria-hidden="true" />
                  Apply Filters
                </button>
              </div>
            </form>

            {/* Error state */}
            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-red-300 bg-status-danger-bg p-5 text-status-danger dark:border-red-500/50"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-semibold">{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAudit()}
                  className="min-h-touch rounded-control border border-red-400 bg-brand-surface px-4 py-2 text-sm font-bold text-status-danger"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Loading state */}
            {loading && (
              <div
                aria-busy="true"
                aria-label="Loading masked audit log"
                className="h-64 animate-pulse rounded-card border border-brand-blue/15 bg-brand-surface dark:border-sky-300/20"
              />
            )}

            {/* Empty state */}
            {!loading && !error && events.length === 0 && (
              <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-10 text-center shadow-sm dark:border-sky-300/20">
                <h2 className="text-lg font-bold text-brand-heading">
                  No audit events match your filters
                </h2>
                <p className="mt-1 text-sm text-brand-ink-muted">
                  Try widening your date range or clearing the actor/action filters.
                </p>
              </div>
            )}

            {/* Audit Table */}
            {!loading && !error && events.length > 0 && (
              <div className="overflow-hidden rounded-card border border-brand-blue/15 bg-brand-surface shadow-sm dark:border-sky-300/20">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-brand-blue/15 bg-brand-cream text-xs font-bold uppercase tracking-wider text-brand-heading dark:border-sky-300/20">
                      <tr>
                        <th className="px-4 py-3">Timestamp</th>
                        <th className="px-4 py-3">Actor (Masked)</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3">Case ID</th>
                        <th className="px-4 py-3">Model Tier</th>
                        <th className="px-4 py-3">Confidence</th>
                        <th className="px-4 py-3">Masked Metadata Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-blue/10 dark:divide-sky-300/15">
                      {events.map((ev) => {
                        const prefixMap = {
                          user: "USR",
                          officer: "OFF",
                          admin: "ADM",
                          helper: "HLP",
                          system: "SYS",
                        } as const;
                        const maskedActor = ensureMaskedRef(
                          ev.actorRef,
                          prefixMap[ev.actorType] ?? "USR"
                        );

                        return (
                          <tr
                            key={ev.id}
                            className="align-top transition hover:bg-brand-cream/60"
                          >
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-brand-ink-muted">
                              {formatShortDateTime(ev.ts)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-brand-heading">
                              {maskedActor}
                              <span className="ml-1.5 font-sans font-normal text-brand-ink-muted">
                                ({ev.actorType})
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase text-brand-ink">
                              {ev.role}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className="rounded-md border border-brand-blue/20 bg-brand-muted px-2 py-0.5 font-mono text-xs font-semibold text-brand-ink dark:border-sky-300/20">
                                {ev.action}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                              {ev.caseId ? (
                                <Link
                                  href={`/officer/cases/${encodeURIComponent(
                                    ev.caseId
                                  )}`}
                                  className="font-semibold text-brand-heading underline hover:text-status-warning"
                                >
                                  {ev.caseId}
                                </Link>
                              ) : (
                                <span className="text-brand-ink-muted">—</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <AiTierBadge tier={ev.modelTier} />
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <ConfidenceBadge confidence={ev.confidence} />
                            </td>
                            <td className="min-w-[240px] max-w-md px-4 py-3 text-xs text-brand-ink-muted">
                              {formatMaskedMetadataSummary(ev)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-blue/15 bg-brand-cream px-4 py-3 text-sm dark:border-sky-300/20">
                  <div className="text-brand-ink-muted">
                    Showing page <strong className="text-brand-heading">{page}</strong>{" "}
                    of <strong className="text-brand-heading">{totalPages}</strong> (
                    <strong>{total}</strong> masked events · {PAGE_LIMIT}/page)
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex min-h-touch items-center gap-1 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-semibold text-brand-heading hover:bg-brand-muted disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-300/25"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      className="inline-flex min-h-touch items-center gap-1 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-semibold text-brand-heading hover:bg-brand-muted disabled:cursor-not-allowed disabled:opacity-50 dark:border-sky-300/25"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </OfficerShell>
  );
}
