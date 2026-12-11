"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { GoogleAuthDivider, GoogleButton } from "@/components/auth/GoogleButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import {
  consumePendingOfficerAuthError,
  loginOfficerWithCredentials,
  loginOfficerWithGoogle,
  resolveOfficerSession,
  sendOfficerPasswordReset,
  type OfficerSession,
} from "../_lib/auth";

export type StaffPortalRole = "officer" | "admin";

/**
 * Validates and resolves a post-login redirect path for staff accounts.
 * Rejects protocol-relative or external URLs and enforces role route boundaries.
 */
export function resolveSafeStaffRedirect(
  nextParam: string | null | undefined,
  role: StaffPortalRole
): string {
  const fallback = role === "admin" ? "/admin/dashboard" : "/officer/dashboard";
  if (!nextParam) return fallback;
  const trimmed = nextParam.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return fallback;
  }
  if (
    role === "admin" &&
    (trimmed.startsWith("/admin") || trimmed.startsWith("/officer"))
  ) {
    return trimmed;
  }
  if (role === "officer" && trimmed.startsWith("/officer")) {
    return trimmed;
  }
  return fallback;
}

interface OfficerLoginCardProps {
  onSignedIn: (session: OfficerSession) => void;
  portalRole?: StaffPortalRole;
  subtitle?: string;
}

export function OfficerLoginCard({
  onSignedIn,
  portalRole = "officer",
  subtitle,
}: OfficerLoginCardProps) {
  const authCtx = useOptionalAuth();
  const copy = getRedesignCopy("en");
  const isAdminPortal = portalRole === "admin";
  const resolvedSubtitle =
    subtitle ??
    (isAdminPortal
      ? copy.portals.adminDesc
      : "Separate Officer & Compliance Admin login. Sign in to review escalated thin-file referrals, manage SLA queues, and inspect masked audit logs.");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(() =>
    consumePendingOfficerAuthError()
  );

  useEffect(() => {
    const redirectResult = authCtx?.googleRedirectResult;
    if (!redirectResult) return;
    authCtx.consumeGoogleRedirectResult();
    if (redirectResult.role === "officer" || redirectResult.role === "admin") {
      void resolveOfficerSession(redirectResult.user, false).then((session) => {
        if (session) onSignedIn(session);
      });
    }
  }, [authCtx, onSignedIn]);

  async function handleGoogleOfficerSignIn() {
    setError(null);
    setResetSuccess(null);
    setGoogleLoading(true);
    try {
      if (authCtx) {
        const outcome = await authCtx.signInWithGoogle({
          preferredLang: "en",
          allowedRoles: ["officer", "admin"],
        });
        if (!outcome) return;
        const session = await resolveOfficerSession(outcome.user, false);
        if (!session) {
          await authCtx.signOut();
          setError(
            "Access denied: this account does not have an officer or admin role claim."
          );
          return;
        }
        onSignedIn(session);
      } else {
        const session = await loginOfficerWithGoogle();
        if (session) {
          onSignedIn(session);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResetSuccess(null);
    setLoading(true);
    try {
      const session = await loginOfficerWithCredentials({
        email,
        password,
      });
      onSignedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setResetSuccess(null);
    setResetLoading(true);
    try {
      await sendOfficerPasswordReset(email);
      setResetSuccess(
        `Password reset email sent to ${email.trim().toLowerCase()}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send password reset email."
      );
    } finally {
      setResetLoading(false);
    }
  }

  const isBusy = loading || googleLoading;

  return (
    <div className="min-h-screen bg-brand-cream px-4 py-10 text-brand-ink dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-bold text-brand-blue hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-900 dark:text-sky-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Borrower Home
          </Link>
          <ThemeToggle lang="en" />
        </div>
        <header className="mb-8 text-center">
          <div
            className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm ring-2 ${
              isAdminPortal
                ? "bg-brand-blue text-white ring-sky-400/50 dark:bg-sky-900 dark:text-sky-200 dark:ring-sky-500/40"
                : "bg-brand-saffron-light text-amber-700 ring-brand-saffron/60 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/40"
            }`}
          >
            {isAdminPortal ? (
              <KeyRound className="h-8 w-8" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-8 w-8" aria-hidden="true" />
            )}
          </div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-blue dark:text-sky-200">
            CreditSetu Lite · Separate Staff &amp; Compliance Portal
          </p>
          <h1 className="mt-1 text-3xl font-bold text-brand-blue dark:text-sky-200">
            {isAdminPortal ? copy.portals.adminTitle : copy.portals.officerTitle}
          </h1>
          <p className="mt-2 text-base text-brand-ink-muted dark:text-slate-300">
            {resolvedSubtitle}
          </p>
          <p className="mt-2 text-xs font-medium text-brand-ink-muted dark:text-slate-400">
            Separate from the Borrower Home (
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800 dark:text-slate-200">
              /
            </code>
            ) experience. Officers route to{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800 dark:text-slate-200">
              /officer/dashboard
            </code>{" "}
            and Admins route to{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800 dark:text-slate-200">
              /admin/dashboard
            </code>
            .
          </p>
        </header>

        <section
          aria-labelledby="login-heading"
          className={`rounded-card border-2 bg-brand-surface p-6 shadow-sm dark:bg-slate-900 sm:p-8 ${
            isAdminPortal
              ? "border-brand-blue/30 dark:border-sky-500/40"
              : "border-amber-300 dark:border-amber-500/40"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="login-heading"
              className="text-xl font-bold text-brand-blue dark:text-sky-200"
            >
              Sign in with Work Credentials
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide ${
                isAdminPortal
                  ? "bg-brand-blue/10 text-brand-blue dark:bg-sky-500/20 dark:text-sky-200"
                  : "bg-brand-saffron-light text-brand-blue-dark dark:bg-amber-500/20 dark:text-amber-200"
              }`}
            >
              {isAdminPortal ? "Admin Portal" : "Officer Portal"}
            </span>
          </div>

          {(error || authCtx?.error) && (
            <div
              role="alert"
              className="mt-4 rounded-control border border-red-300 bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200"
            >
              {error ?? authCtx?.error}
            </div>
          )}

          {resetSuccess && (
            <div
              role="status"
              className="mt-4 rounded-control border border-status-success bg-status-success-bg px-4 py-3 text-sm font-medium text-status-success dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              {resetSuccess}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="officer-email"
                className="block text-sm font-semibold text-brand-ink dark:text-slate-200"
              >
                Work Email
              </label>
              <input
                id="officer-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 block min-h-touch w-full rounded-control border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink focus:border-brand-blue dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
                placeholder={
                  isAdminPortal
                    ? "admin@your-organization.org"
                    : "officer@your-organization.org"
                }
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="officer-password"
                  className="block text-sm font-semibold text-brand-ink dark:text-slate-200"
                >
                  Password
                </label>
                <button
                  type="button"
                  disabled={resetLoading || isBusy}
                  onClick={() => void handleForgotPassword()}
                  className="text-xs font-bold text-brand-blue underline hover:text-brand-blue-dark disabled:opacity-60 dark:text-sky-200 dark:hover:text-sky-100"
                >
                  {resetLoading ? "Sending reset..." : "Forgot Password?"}
                </button>
              </div>
              <input
                id="officer-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 block min-h-touch w-full rounded-control border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink focus:border-brand-blue dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className={`flex min-h-touch w-full items-center justify-center gap-2 rounded-control px-5 py-3 text-base font-bold transition disabled:opacity-60 ${
                isAdminPortal
                  ? "bg-brand-blue text-white hover:bg-brand-blue-dark dark:bg-sky-700 dark:hover:bg-sky-600"
                  : "bg-brand-saffron text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white"
              }`}
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
              {loading
                ? "Signing in..."
                : isAdminPortal
                  ? copy.portals.adminCta
                  : copy.portals.officerCta}
            </button>
          </form>

          <GoogleAuthDivider lang="en" />
          <GoogleButton
            lang="en"
            variant="continue"
            loading={googleLoading}
            disabled={isBusy}
            onClick={() => void handleGoogleOfficerSignIn()}
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control border border-slate-200 bg-brand-cream px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            <span className="font-semibold text-brand-ink-muted dark:text-slate-300">
              {isAdminPortal
                ? "Need the Credit Officer review portal?"
                : "Are you a Compliance Admin?"}
            </span>
            <Link
              href={isAdminPortal ? "/officer/login" : "/officer/login?role=admin"}
              className="font-extrabold text-brand-blue underline dark:text-sky-200"
            >
              {isAdminPortal ? copy.portals.officerTitle : copy.portals.adminTitle}
            </Link>
          </div>

          <p className="mt-5 text-sm text-brand-ink-muted dark:text-slate-300">
            Authenticated via Firebase Auth custom claims (
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800 dark:text-slate-200">
              officer
            </code>{" "}
            /{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800 dark:text-slate-200">
              admin
            </code>
            ) with{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800 dark:text-slate-200">
              Authorization: Bearer &lt;token&gt;
            </code>
            . Staff accounts are provisioned by an administrator; self-service staff signup is disabled.
          </p>
        </section>
      </div>
    </div>
  );
}
