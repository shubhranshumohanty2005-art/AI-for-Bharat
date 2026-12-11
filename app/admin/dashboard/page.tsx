"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Cpu,
  Database,
  FileText,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCurrentIdToken } from "@/lib/firebase/client";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import {
  useAdminOverview,
  useOfficerQueue,
  type AdminOverviewData,
} from "@/lib/hooks/useDashboardData";
import {
  fetchAdminAudit,
  OfficerApiError,
} from "@/app/officer/_lib/api";
import type { OfficerSession } from "@/app/officer/_lib/auth";
import { ensureMaskedRef } from "@/app/officer/_lib/utils";
import { OfficerShell } from "@/app/officer/_components/OfficerShell";

interface HealthSnapshot {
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

export default function AdminDashboardPage() {
  const router = useRouter();
  const auth = useAuth();
  const effectiveRole = auth.role ?? auth.profile?.role ?? null;

  useEffect(() => {
    if (!auth.loading && !auth.user) {
      router.replace("/officer/login?role=admin&next=/admin/dashboard");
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

  const isAdminSession = Boolean(session && session.role === "admin");
  const {
    overview,
    isLoading: overviewLoading,
    error: overviewError,
    mutate: mutateOverview,
  } = useAdminOverview(isAdminSession);
  const {
    counts,
    isLoading: queueLoading,
    mutate: mutateQueue,
  } = useOfficerQueue("all", "priority", isAdminSession);

  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [metaLoading, setMetaLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const debouncedUserSearch = useDebouncedValue(userSearch, 200);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const loading = overviewLoading || queueLoading || metaLoading;
  const error = actionError ?? (overviewError ? `${overviewError.code}: ${overviewError.message}` : null);
  const setError = setActionError;

  const loadMetaData = useCallback(async () => {
    if (!isAdminSession) return;
    setMetaLoading(true);
    try {
      const [healthRes, auditRes] = await Promise.all([
        fetch("/api/health", { cache: "no-store" }),
        fetchAdminAudit({ page: 1, limit: 1 }),
      ]);
      if (healthRes.ok) {
        const healthData = (await healthRes.json()) as HealthSnapshot;
        setHealth(healthData);
      }
      setAuditTotal(auditRes.total);
    } catch (err) {
      if (err instanceof OfficerApiError) {
        setActionError(`${err.code}: ${err.message}`);
      }
    } finally {
      setMetaLoading(false);
    }
  }, [isAdminSession]);

  const loadAdminData = useCallback(async () => {
    if (!isAdminSession) return;
    setActionError(null);
    await Promise.all([mutateOverview(), mutateQueue(), loadMetaData()]);
  }, [isAdminSession, loadMetaData, mutateOverview, mutateQueue]);

  useEffect(() => {
    if (isAdminSession) {
      void loadMetaData();
    }
  }, [isAdminSession, loadMetaData]);

  async function handleSignOut() {
    await auth.signOut();
    await Promise.all([
      mutateOverview(undefined, { revalidate: false }),
      mutateQueue(undefined, { revalidate: false }),
    ]);
    setHealth(null);
    setAuditTotal(0);
  }

  if (auth.loading || !auth.user) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-blue dark:bg-slate-950 dark:text-sky-200"
      >
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Loader2
            className="h-5 w-5 animate-spin text-brand-blue dark:text-sky-200"
            aria-hidden="true"
          />
          <span className="font-bold">
            {auth.loading ? "Loading Admin Console..." : "Redirecting to Admin Sign In..."}
          </span>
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
            Admin Role Required
          </h1>
          <p className="text-sm text-brand-ink-muted dark:text-slate-300">
            Your current account has role <code>{effectiveRole ?? "user"}</code>. Please sign in with a Compliance Admin account.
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

  if (session.role !== "admin") {
    return (
      <OfficerShell
        session={session}
        activeNav="admin"
        usingFallback={false}
        onSignOut={() => void handleSignOut()}
      >
        <div className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-brand-blue dark:text-sky-200">
            Admin Role Required
          </h1>
          <p className="mt-2 text-sm text-brand-ink-muted dark:text-slate-300">
            Administrators view system health, user/officer rosters, and masked append-only audit logs. You are currently signed in as <code>{session.role}</code> ({session.maskedRef}).
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-4 inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-dark dark:bg-brand-saffron dark:text-brand-blue-dark"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out &amp; Switch to Admin
          </button>
        </div>
      </OfficerShell>
    );
  }

  const filteredUsers = (overview?.users ?? []).filter((u) => {
    const q = debouncedUserSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.maskedRef.toLowerCase().includes(q) ||
      (u.personaRef ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <OfficerShell
      session={session}
      activeNav="admin"
      usingFallback={false}
      onSignOut={() => void handleSignOut()}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h1 className="text-2xl font-bold text-brand-blue dark:text-sky-200">
              Admin Operations &amp; Compliance Dashboard
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted dark:text-slate-300">
              Registered users, officer SLA monitoring, AI tier circuit status, and masked audit oversight.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadAdminData()}
              disabled={loading}
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-brand-blue hover:bg-brand-muted disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>
            <Link
              href="/admin/audit"
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-dark dark:bg-brand-saffron dark:text-brand-blue-dark"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Open Masked Audit Log
            </Link>
            <Link
              href="/officer/dashboard"
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-white px-4 py-2.5 text-sm font-bold text-brand-blue hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
            >
              Officer Queue Overview
            </Link>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-red-300 bg-status-danger-bg p-5 text-status-danger dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold">Unable to load admin overview</h2>
                <p className="text-sm">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="min-h-touch rounded-control border border-red-400 bg-white px-4 py-2 text-sm font-bold text-status-danger hover:bg-red-50 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-slate-800"
            >
              Retry
            </button>
          </div>
        )}

        {loading && !overview && (
          <div aria-busy="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-card border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        )}

        {/* Metrics Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted dark:text-slate-300">
              <Users className="h-4 w-4 text-brand-blue dark:text-sky-200" /> Registered Users / Officers
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue dark:text-sky-200">
              {loading && !overview
                ? "—"
                : `${overview?.metrics.totalRegisteredUsers ?? 0} / ${overview?.metrics.totalOfficers ?? 0}`}
            </p>
            <p className="mt-1 text-xs text-brand-ink-muted dark:text-slate-400">
              Completed Assessments: {overview?.metrics.completedAssessments ?? 0}
            </p>
          </div>

          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted dark:text-slate-300">
              <Database className="h-4 w-4 text-brand-blue dark:text-sky-200" /> Database &amp; Referrals
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue dark:text-sky-200">
              {health?.db.mode ?? "—"} ({overview?.metrics.totalReferrals ?? 0})
            </p>
            <p className="mt-1 text-xs text-status-success dark:text-emerald-400">
              {health?.db.ok ? "Connected & healthy" : loading ? "Checking..." : "Unavailable"}
            </p>
          </div>

          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted dark:text-slate-300">
              <Cpu className="h-4 w-4 text-brand-blue dark:text-sky-200" /> AI Requests / Circuit
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue dark:text-sky-200">
              {health ? `${health.ai.dailyCallsUsed} / ${health.ai.dailyCap}` : "—"}
            </p>
            <p className="mt-1 text-xs text-brand-ink-muted dark:text-slate-400">
              Circuit: {health?.ai.circuitState ?? "unknown"} · Errors: {overview?.metrics.systemErrors ?? 0}
            </p>
          </div>

          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted dark:text-slate-300">
              <AlertTriangle className="h-4 w-4 text-status-danger dark:text-red-400" /> Audit Events / SLA Overdue
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue dark:text-sky-200">
              {auditTotal} / <span className="text-status-danger dark:text-red-400">{counts.sla_overdue ?? 0}</span>
            </p>
            <p className="mt-1 text-xs text-brand-ink-muted dark:text-slate-400">
              Pending Officer Review: {counts.pending ?? 0}
            </p>
          </div>
        </div>

        {/* User Management & Officer Management */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="space-y-3 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-brand-blue dark:text-sky-200">
                <Users className="h-4 w-4" /> User Management (Masked)
              </h2>
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search USR / persona..."
                aria-label="Search masked users"
                className="rounded-control border border-slate-300 bg-white px-3 py-1.5 text-xs text-brand-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>
            <div className="space-y-2">
              {filteredUsers.length === 0 ? (
                <p className="rounded-control bg-brand-cream px-3 py-4 text-center text-xs text-brand-ink-muted dark:bg-slate-800 dark:text-slate-300">
                  {loading ? "Loading users..." : "No matching registered users."}
                </p>
              ) : (
                filteredUsers.map((u) => {
                  const suspended = u.status === "SUSPENDED";
                  const nextStatus = suspended ? "ACTIVE" : "SUSPENDED";
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-2 rounded-control bg-brand-cream px-3 py-2 text-xs dark:bg-slate-800/70"
                    >
                      <div>
                        <p className="font-bold text-brand-blue dark:text-sky-200">{u.maskedRef}</p>
                        <p className="text-brand-ink-muted dark:text-slate-300">
                          Persona: {u.personaRef ?? "none"} · Lang: {u.preferredLang.toUpperCase()} · Auth:{" "}
                          {u.authProvider === "google" ? "Google" : "Email"}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={updatingUserId === u.id}
                        onClick={async () => {
                          setUpdatingUserId(u.id);
                          setError(null);
                          try {
                            const token = await getCurrentIdToken();
                            if (!token) throw new Error("Authentication required.");
                            const res = await fetch("/api/admin/overview", {
                              method: "PATCH",
                              headers: {
                                "Content-Type": "application/json",
                                Accept: "application/json",
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ userId: u.id, status: nextStatus }),
                            });
                            if (!res.ok) throw new Error(`HTTP ${res.status}`);
                            await mutateOverview(
                              (prev: AdminOverviewData | undefined) =>
                                prev
                                  ? {
                                      ...prev,
                                      users: prev.users.map((row) =>
                                        row.id === u.id ? { ...row, status: nextStatus } : row
                                      ),
                                    }
                                  : prev,
                              { revalidate: true }
                            );
                          } catch (err) {
                            setError(
                              err instanceof Error ? err.message : "Failed to update user status."
                            );
                          } finally {
                            setUpdatingUserId(null);
                          }
                        }}
                        className={`rounded px-2.5 py-1 font-bold disabled:opacity-60 ${
                          suspended
                            ? "bg-status-danger-bg text-status-danger dark:bg-red-950/60 dark:text-red-300"
                            : "bg-status-success-bg text-status-success dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {suspended ? "Suspended (Reactivate)" : "Active (Suspend)"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="space-y-3 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-bold text-brand-blue dark:text-sky-200">
              <UserCheck className="h-4 w-4" /> Officer SLA &amp; Activity Monitor
            </h2>
            <div className="space-y-2">
              {(overview?.officers ?? []).length === 0 ? (
                <p className="rounded-control bg-brand-cream px-3 py-4 text-center text-xs text-brand-ink-muted dark:bg-slate-800 dark:text-slate-300">
                  {loading ? "Loading officers..." : "No officers found."}
                </p>
              ) : (
                (overview?.officers ?? []).map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between gap-2 rounded-control bg-brand-cream px-3 py-2 text-xs dark:bg-slate-800/70"
                  >
                    <div>
                      <p className="font-bold text-brand-blue dark:text-sky-200">{o.maskedRef}</p>
                      <p className="text-brand-ink-muted dark:text-slate-300">
                        Lang: {o.preferredLang.toUpperCase()} · Decisions Recorded: {o.assignedOrDecided}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-brand-blue dark:text-sky-200">Queue: {o.pendingQueueCount}</p>
                      <p className="font-bold text-status-danger dark:text-red-400">SLA Overdue: {o.slaBreachedCount}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 font-bold text-brand-blue dark:text-sky-200">
            <ShieldCheck className="h-5 w-5 text-brand-saffron-dark dark:text-amber-300" aria-hidden="true" />
            <span>AI Provider Fallback Chain Status</span>
          </div>
          <p className="mt-2 text-sm text-brand-ink-muted dark:text-slate-300">
            Groq Configured: <strong>{health?.ai.groqConfigured ? "Yes" : "Fallback Template"}</strong> ·{" "}
            NVIDIA NIM Configured: <strong>{health?.ai.nvidiaConfigured ? "Yes" : "Fallback Template"}</strong> ·{" "}
            Deterministic Template Engine: <strong>Always Active</strong>
          </p>
        </div>
      </div>
    </OfficerShell>
  );
}
