"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Cpu,
  Database,
  FileText,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { fetchAdminAudit, fetchOfficerQueue } from "@/app/officer/_lib/api";
import {
  clearOfficerSession,
  DEMO_ADMIN_SESSION,
  loadOfficerSession,
  saveOfficerSession,
  type OfficerSession,
} from "@/app/officer/_lib/auth";
import { OfficerLoginCard } from "@/app/officer/_components/OfficerLoginCard";
import { OfficerShell } from "@/app/officer/_components/OfficerShell";

interface HealthSnapshot {
  ok: boolean;
  env: string;
  demoMode: boolean;
  db: { ok: boolean; mode: string };
  ai: {
    groqConfigured: boolean;
    nvidiaConfigured: boolean;
    circuitState: string;
    dailyCallsUsed: number;
    dailyCap: number;
  };
}

interface AdminOverviewData {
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

export default function AdminDashboardPage() {
  const [session, setSession] = useState<OfficerSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [userSearch, setUserSearch] = useState("");
  const [suspendedIds, setSuspendedIds] = useState<string[]>([]);

  useEffect(() => {
    setSession(loadOfficerSession());
    setAuthReady(true);
  }, []);

  useEffect(() => {
    if (!session || session.role !== "admin") return;
    const headers = {
      "x-demo-user": session.userId,
      "x-demo-role": session.role,
    };
    fetch("/api/health")
      .then((r) => r.json())
      .then((data: HealthSnapshot) => setHealth(data))
      .catch(() => null);

    fetch("/api/admin/overview", { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: AdminOverviewData | null) => {
        if (data) setOverview(data);
      })
      .catch(() => null);

    fetchOfficerQueue("all", "priority", session)
      .then((res) => setCounts(res.counts))
      .catch(() => null);

    fetchAdminAudit({ page: 1, limit: 1 }, session)
      .then((res) => setAuditTotal(res.total))
      .catch(() => null);
  }, [session]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-blue">
        Loading Admin Console...
      </div>
    );
  }

  if (!session) {
    return <OfficerLoginCard onSignedIn={setSession} />;
  }

  if (session.role !== "admin") {
    return (
      <OfficerShell
        session={session}
        activeNav="admin"
        onSignOut={() => {
          clearOfficerSession();
          setSession(null);
        }}
        onSwitchSession={setSession}
      >
        <div className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm">
          <h1 className="text-xl font-bold text-brand-blue">Admin Role Required</h1>
          <p className="mt-2 text-sm text-brand-ink-muted">
            Administrators view system health, user/officer rosters, and masked append-only audit logs.
          </p>
          <button
            type="button"
            onClick={() => {
              saveOfficerSession(DEMO_ADMIN_SESSION);
              setSession(DEMO_ADMIN_SESSION);
            }}
            className="mt-4 inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-2.5 text-sm font-bold text-white"
          >
            Switch to Demo Admin
          </button>
        </div>
      </OfficerShell>
    );
  }

  const filteredUsers = (overview?.users ?? []).filter((u) => {
    const q = userSearch.trim().toLowerCase();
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
      onSignOut={() => {
        clearOfficerSession();
        setSession(null);
      }}
      onSwitchSession={setSession}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-brand-blue">
              Admin Operations &amp; Compliance Dashboard
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted">
              Registered users, officer SLA monitoring, AI tier circuit status, and masked audit oversight.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/admin/audit"
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-dark"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Open Masked Audit Log
            </Link>
            <Link
              href="/officer/dashboard"
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-white px-4 py-2.5 text-sm font-bold text-brand-blue hover:bg-brand-muted"
            >
              Officer Queue Overview
            </Link>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted">
              <Users className="h-4 w-4 text-brand-blue" /> Registered Users / Officers
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue">
              {overview?.metrics.totalRegisteredUsers ?? 3} / {overview?.metrics.totalOfficers ?? 2}
            </p>
            <p className="mt-1 text-xs text-brand-ink-muted">
              Completed Assessments: {overview?.metrics.completedAssessments ?? 0}
            </p>
          </div>

          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted">
              <Database className="h-4 w-4 text-brand-blue" /> Database &amp; Referrals
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue">
              {health?.db.mode ?? "memory-demo"} ({overview?.metrics.totalReferrals ?? 0})
            </p>
            <p className="mt-1 text-xs text-status-success">
              {health?.db.ok ? "Connected & healthy" : "Checking..."}
            </p>
          </div>

          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted">
              <Cpu className="h-4 w-4 text-brand-blue" /> AI Requests / Circuit
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue">
              {health ? `${health.ai.dailyCallsUsed} / ${health.ai.dailyCap}` : "0 / 2000"}
            </p>
            <p className="mt-1 text-xs text-brand-ink-muted">
              Circuit: {health?.ai.circuitState ?? "closed"} · Errors: {overview?.metrics.systemErrors ?? 0}
            </p>
          </div>

          <div className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-ink-muted">
              <AlertTriangle className="h-4 w-4 text-status-danger" /> Audit Events / SLA Overdue
            </div>
            <p className="mt-2 text-2xl font-extrabold text-brand-blue">
              {auditTotal} / <span className="text-status-danger">{counts.sla_overdue ?? 0}</span>
            </p>
            <p className="mt-1 text-xs text-brand-ink-muted">
              Pending Officer Review: {counts.pending ?? 0}
            </p>
          </div>
        </div>

        {/* User Management & Officer Management */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-brand-blue">
                <Users className="h-4 w-4" /> User Management (Masked)
              </h2>
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search USR / persona..."
                className="rounded-control border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <div className="space-y-2">
              {filteredUsers.map((u) => {
                const suspended = suspendedIds.includes(u.id);
                return (
                  <div key={u.id} className="flex items-center justify-between gap-2 rounded-control bg-brand-cream px-3 py-2 text-xs">
                    <div>
                      <p className="font-bold text-brand-blue">{u.maskedRef}</p>
                      <p className="text-brand-ink-muted">
                        Persona: {u.personaRef ?? "none"} · Lang: {u.preferredLang.toUpperCase()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSuspendedIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                        )
                      }
                      className={`rounded px-2.5 py-1 font-bold ${
                        suspended
                          ? "bg-status-danger-bg text-status-danger"
                          : "bg-status-success-bg text-status-success"
                      }`}
                    >
                      {suspended ? "Suspended (Reactivate)" : "Active (Suspend)"}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-card border border-slate-200 bg-brand-surface p-5 shadow-sm space-y-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-brand-blue">
              <UserCheck className="h-4 w-4" /> Officer SLA &amp; Activity Monitor
            </h2>
            <div className="space-y-2">
              {(overview?.officers ?? []).map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2 rounded-control bg-brand-cream px-3 py-2 text-xs">
                  <div>
                    <p className="font-bold text-brand-blue">{o.maskedRef}</p>
                    <p className="text-brand-ink-muted">
                      Lang: {o.preferredLang.toUpperCase()} · Decisions Recorded: {o.assignedOrDecided}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-brand-blue">Queue: {o.pendingQueueCount}</p>
                    <p className="font-bold text-status-danger">SLA Overdue: {o.slaBreachedCount}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-brand-blue">
            <ShieldCheck className="h-5 w-5 text-brand-saffron-dark" aria-hidden="true" />
            <span>AI Provider Fallback Chain Status</span>
          </div>
          <p className="mt-2 text-sm text-brand-ink-muted">
            Groq Configured: <strong>{health?.ai.groqConfigured ? "Yes" : "Fallback / Demo"}</strong> ·{" "}
            NVIDIA NIM Configured: <strong>{health?.ai.nvidiaConfigured ? "Yes" : "Fallback / Demo"}</strong> ·{" "}
            Deterministic Template Engine: <strong>Always Active</strong>
          </p>
        </div>
      </div>
    </OfficerShell>
  );
}
