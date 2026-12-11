"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, LogOut } from "lucide-react";
import {
  OfficerLoginCard,
  resolveSafeStaffRedirect,
} from "@/app/officer/_components/OfficerLoginCard";
import {
  onOfficerAuthStateChanged,
  signOutOfficer,
  type OfficerSession,
} from "@/app/officer/_lib/auth";

function AdminLoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const [existingSession, setExistingSession] = useState<OfficerSession | null>(
    null
  );
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onOfficerAuthStateChanged((session) => {
      setExistingSession(session);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  function handleSignedIn(session: OfficerSession) {
    setExistingSession(session);
    router.push(resolveSafeStaffRedirect(nextParam, session.role));
  }

  async function handleClearSession() {
    await signOutOfficer();
    setExistingSession(null);
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink dark:bg-slate-950 dark:text-slate-100">
        <p className="text-lg font-medium text-brand-blue dark:text-sky-200">
          Loading Admin Portal Login...
        </p>
      </div>
    );
  }

  const targetHref = existingSession
    ? resolveSafeStaffRedirect(nextParam, existingSession.role)
    : "/admin/dashboard";

  return (
    <div>
      {existingSession && (
        <div className="border-b border-brand-blue/20 bg-brand-saffron-light px-4 py-3 text-brand-blue-dark dark:border-slate-700 dark:bg-slate-900 dark:text-sky-200">
          <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2
                className="h-4 w-4 text-status-success dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>
                Active session: <strong>{existingSession.maskedRef}</strong> (
                {existingSession.role})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={targetHref}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-blue px-3.5 py-1.5 text-sm font-bold text-white hover:bg-brand-blue-dark dark:bg-brand-saffron dark:text-brand-blue-dark"
              >
                Continue to {existingSession.role === "admin" ? "Admin" : "Officer"} Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleClearSession}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/30 bg-white px-3 py-1.5 text-sm font-semibold text-brand-blue hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      <OfficerLoginCard
        portalRole="admin"
        onSignedIn={handleSignedIn}
        subtitle="Sign in with a Compliance Admin account to view system health, user/officer rosters, SLA metrics, and masked audit logs."
      />
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink dark:bg-slate-950 dark:text-slate-100">
          <p className="text-lg font-medium text-brand-blue dark:text-sky-200">
            Loading Admin Portal Login...
          </p>
        </div>
      }
    >
      <AdminLoginPageInner />
    </Suspense>
  );
}
