"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  ClipboardList,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { signOutOfficer, type OfficerSession } from "../_lib/auth";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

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
  children,
}: OfficerShellProps) {
  async function handleSignOutClick() {
    try {
      await signOutOfficer();
    } finally {
      onSignOut();
    }
  }

  return (
    <div className="min-h-screen bg-brand-cream text-brand-ink">
      <header className="border-b border-brand-blue-dark bg-[#0B2A5B] text-white shadow-sm dark:border-sky-300/15 dark:bg-[#07152E]">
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
                    title="API unavailable; showing offline cache notice"
                  >
                    Offline Fallback
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-200">
                Signed in as{" "}
                <span className="font-semibold text-white">
                  {session.maskedRef}
                </span>{" "}
                ({session.role})
              </p>
            </div>
          </div>

          <nav
            aria-label="Officer and Admin navigation"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/officer/dashboard"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition-colors ${
                activeNav === "overview"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Officer Overview
            </Link>

            <Link
              href="/officer/queue"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition-colors ${
                activeNav === "queue" || activeNav === "case"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              Referral Queue
            </Link>

            <Link
              href="/admin/dashboard"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition-colors ${
                activeNav === "admin"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <Activity className="h-4 w-4" aria-hidden="true" />
              Admin Dashboard
            </Link>

            <Link
              href="/admin/audit"
              className={`inline-flex min-h-touch items-center gap-2 rounded-control px-3.5 py-2 text-sm font-semibold transition-colors ${
                activeNav === "audit"
                  ? "bg-brand-saffron text-brand-blue-dark"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Audit Logs
            </Link>

            <Link
              href="/"
              className="inline-flex min-h-touch items-center gap-2 rounded-control border border-white/25 bg-brand-blue-dark/60 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-dark"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Borrower Home
            </Link>

            <ThemeToggle tone="on-dark" compact />

            <button
              type="button"
              onClick={() => void handleSignOutClick()}
              className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-white/30 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10"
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
