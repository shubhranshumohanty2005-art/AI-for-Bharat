"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, LogOut } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { loadSavedLang } from "@/lib/api/borrowerSession";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";
import {
  OfficerLoginCard,
  resolveSafeStaffRedirect,
  type StaffPortalRole,
} from "../_components/OfficerLoginCard";
import {
  onOfficerAuthStateChanged,
  signOutOfficer,
  type OfficerSession,
} from "../_lib/auth";

function OfficerLoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleParam = searchParams.get("role");
  const nextParam = searchParams.get("next");
  const portalRole: StaffPortalRole =
    roleParam === "admin" ? "admin" : "officer";

  const [existingSession, setExistingSession] = useState<OfficerSession | null>(
    null
  );
  const [authReady, setAuthReady] = useState(false);
  const [lang, setLang] = useState<Lang>("en");

  useEffect(() => {
    setLang(loadSavedLang());
    const unsubscribe = onOfficerAuthStateChanged((session) => {
      setExistingSession(session);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useLocaleLoaded(lang);
  const copy = getRedesignCopy(lang);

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
          {portalRole === "admin" ? copy.portals.loadingAdmin : copy.portals.loadingOfficer}
        </p>
      </div>
    );
  }

  const targetHref = existingSession
    ? resolveSafeStaffRedirect(nextParam, existingSession.role)
    : "/officer/dashboard";

  return (
    <div>
      {existingSession && (
        <div className="border-b border-brand-blue/20 bg-brand-saffron-light px-4 py-3 text-brand-blue-dark dark:border-slate-700 dark:bg-slate-900 dark:text-sky-200">
          <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4 text-status-success dark:text-emerald-400" aria-hidden="true" />
              <span>
                {copy.portals.activeSessionPrefix}{" "}
                <strong>{existingSession.maskedRef}</strong> (
                {existingSession.role === "admin"
                  ? copy.portals.roleAdmin
                  : copy.portals.roleOfficer}
                )
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={targetHref}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-blue px-3.5 py-1.5 text-sm font-bold text-white hover:bg-brand-blue-dark dark:bg-brand-saffron dark:text-brand-blue-dark"
              >
                {existingSession.role === "admin"
                  ? copy.portals.continueToAdminDashboard
                  : copy.portals.continueToOfficerDashboard}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleClearSession}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/30 bg-white px-3 py-1.5 text-sm font-semibold text-brand-blue hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {copy.portals.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      <OfficerLoginCard
        portalRole={portalRole}
        onSignedIn={handleSignedIn}
        subtitle={
          portalRole === "admin"
            ? copy.portals.adminLoginSubtitle
            : copy.portals.officerLoginSubtitle
        }
      />
    </div>
  );
}

export default function OfficerLoginPage() {
  const loadingStaff = getRedesignCopy(loadSavedLang()).portals.loadingStaff;
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink dark:bg-slate-950 dark:text-slate-100">
          <p className="text-lg font-medium text-brand-blue dark:text-sky-200">
            {loadingStaff}
          </p>
        </div>
      }
    >
      <OfficerLoginPageInner />
    </Suspense>
  );
}
