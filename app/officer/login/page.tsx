"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, LogOut } from "lucide-react";
import { OfficerLoginCard } from "../_components/OfficerLoginCard";
import {
  onOfficerAuthStateChanged,
  signOutOfficer,
  type OfficerSession,
} from "../_lib/auth";

export default function OfficerLoginPage() {
  const router = useRouter();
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
    if (session.role === "admin") {
      router.push("/admin/dashboard");
    } else {
      router.push("/officer/dashboard");
    }
  }

  async function handleClearSession() {
    await signOutOfficer();
    setExistingSession(null);
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink">
        <p className="text-lg font-medium text-brand-blue">
          Loading Officer &amp; Admin Login...
        </p>
      </div>
    );
  }

  const targetHref =
    existingSession?.role === "admin"
      ? "/admin/dashboard"
      : "/officer/dashboard";

  return (
    <div>
      {existingSession && (
        <div className="border-b border-brand-blue/20 bg-brand-saffron-light px-4 py-3 text-brand-blue-dark">
          <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />
              <span>
                Active session: <strong>{existingSession.maskedRef}</strong> (
                {existingSession.role})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={targetHref}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-blue px-3.5 py-1.5 text-sm font-bold text-white hover:bg-brand-blue-dark"
              >
                Continue to {existingSession.role === "admin" ? "Admin" : "Officer"} Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleClearSession}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/30 bg-white px-3 py-1.5 text-sm font-semibold text-brand-blue hover:bg-brand-muted"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      <OfficerLoginCard
        onSignedIn={handleSignedIn}
        subtitle="Separate Officer & Compliance Admin login. Officers are routed to the Officer Overview (/officer/dashboard) and Compliance Admins to the Admin Dashboard (/admin/dashboard)."
      />
    </div>
  );
}
