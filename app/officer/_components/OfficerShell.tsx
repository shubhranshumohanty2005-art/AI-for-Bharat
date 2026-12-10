"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  FileText,
  ClipboardList,
  LogOut,
  ArrowLeftRight,
  Home,
  LayoutDashboard,
  Activity,
} from "lucide-react";
import {
  DEMO_ADMIN_SESSION,
  DEMO_OFFICER_SESSION,
  saveOfficerSession,
  type OfficerSession,
} from "../_lib/auth";

interface OfficerShellProps {
  session: OfficerSession;
  activeNav: "overview" | "queue" | "admin" | "audit" | "case";
  usingFallback?: boolean;
  onSignOut: () => void;
  onSwitchSession?: (session: OfficerSession) => void;
  children: React.ReactNode;
}

export function OfficerShell({
  session,
  activeNav,
  usingFallback = false,
  onSignOut,
  onSwitchSession,
  children,
}: OfficerShellProps) {
  function handleQuickSwitch() {
    const target =
      session.role === "officer" ? DEMO_ADMIN_SESSION : DEMO_OFFICER_SESSION;
    saveOfficerSession(target);
    onSwitchSession?.(target);
  }

  return (
    <div className="min-h-screen bg-brand-cream text-brand-ink">
      <header className="border-b border-brand-blue-dark bg-brand-blue text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-saffron text-brand-blue-dark">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold tracking-tight">
                  CreditSetu Lite
                </span>
                <span className="rounded-full bg-brand-saffron px-2.5 py-0.5 text-xs font-bold uppercase text-brand-blue-dark">
                  {session.role === "admin" ? "Admin Console" : "Officer Portal"}
                </span>
                {usingFallback && (
                  <span
                    className="rounded-full border border-amber-300 bg-brand-blue-dark px-2.5 py-0.5 text-xs font-medium text-amber-200"
                    title="Live API route returned fallback; displaying typed local demo fixtures"
                  >
                    Demo Fallback Data
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-200">
                Signed in as{" "}
                <span className="font-semibold text-white">
                  {session.maskedRef}
                </span>{" "}
                ({session.role}) · Synthetic Demo
              </p>
            </div>
          </div>

          <nav
            aria-label="Officer and Admin navigation"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/officer/dashboard"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition ${
                activeNav === "overview"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-brand-blue-light/60 text-white hover:bg-brand-blue-light"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Officer Overview
            </Link>

            <Link
              href="/officer/queue"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition ${
                activeNav === "queue" || activeNav === "case"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-brand-blue-light/60 text-white hover:bg-brand-blue-light"
              }`}
            >
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              Referral Queue
            </Link>

            <Link
              href="/admin/dashboard"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition ${
                activeNav === "admin"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-brand-blue-light/60 text-white hover:bg-brand-blue-light"
              }`}
            >
              <Activity className="h-4 w-4" aria-hidden="true" />
              Admin Dashboard
            </Link>

            <Link
              href="/admin/audit"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition ${
                activeNav === "audit"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-brand-blue-light/60 text-white hover:bg-brand-blue-light"
              }`}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Audit Logs
            </Link>

            <Link
              href="/"
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-white/25 bg-brand-blue-dark/60 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-blue-dark"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Borrower Home
            </Link>

            {session.authMode === "demo" && onSwitchSession && (
              <button
                type="button"
                onClick={handleQuickSwitch}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-white/25 bg-brand-blue-dark/60 px-3.5 py-2 text-sm font-medium text-slate-100 transition hover:bg-brand-blue-dark"
                title="Switch between Demo Officer and Demo Admin"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                Switch to {session.role === "officer" ? "Admin" : "Officer"}
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-white/30 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
