"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { GoogleAuthDivider, GoogleButton } from "@/components/auth/GoogleButton";
import {
  consumePendingOfficerAuthError,
  loginOfficerWithCredentials,
  loginOfficerWithGoogle,
  resolveOfficerSession,
  sendOfficerPasswordReset,
  type OfficerSession,
} from "../_lib/auth";

interface OfficerLoginCardProps {
  onSignedIn: (session: OfficerSession) => void;
  subtitle?: string;
}

export function OfficerLoginCard({
  onSignedIn,
  subtitle = "Separate Officer & Compliance Admin login. Sign in to review escalated thin-file referrals, manage SLA queues, and inspect masked audit logs.",
}: OfficerLoginCardProps) {
  const authCtx = useOptionalAuth();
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
    <div className="min-h-screen bg-brand-cream px-4 py-10 text-brand-ink sm:px-6 lg:px-8">
      <div className="mx-auto max-w-xl">
        <div className="mb-4">
          <Link
            href="/"
            className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-bold text-brand-blue hover:bg-brand-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Borrower Home
          </Link>
        </div>
        <header className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blue text-brand-saffron shadow-sm">
            <ShieldCheck className="h-8 w-8" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-blue">
            CreditSetu Lite · Separate Staff &amp; Compliance Portal
          </p>
          <h1 className="mt-1 text-3xl font-bold text-brand-blue">
            Officer &amp; Compliance Admin Login
          </h1>
          <p className="mt-2 text-base text-brand-ink-muted">{subtitle}</p>
          <p className="mt-2 text-xs font-medium text-brand-ink-muted">
            Separate from the Borrower Home (<code>/</code>) experience. Officers route to{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">/officer/dashboard</code> and Admins route to{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">/admin/dashboard</code>.
          </p>
        </header>

        <section
          aria-labelledby="login-heading"
          className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm sm:p-8"
        >
          <h2
            id="login-heading"
            className="text-xl font-bold text-brand-blue"
          >
            Sign in with Work Credentials
          </h2>

          {(error || authCtx?.error) && (
            <div
              role="alert"
              className="mt-4 rounded-control border border-red-300 bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger"
            >
              {error ?? authCtx?.error}
            </div>
          )}

          {resetSuccess && (
            <div
              role="status"
              className="mt-4 rounded-control border border-status-success bg-status-success-bg px-4 py-3 text-sm font-medium text-status-success"
            >
              {resetSuccess}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="officer-email"
                className="block text-sm font-semibold text-brand-ink"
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
                className="mt-1.5 block min-h-touch w-full rounded-control border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink focus:border-brand-blue"
                placeholder="officer@your-organization.org"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="officer-password"
                  className="block text-sm font-semibold text-brand-ink"
                >
                  Password
                </label>
                <button
                  type="button"
                  disabled={resetLoading || isBusy}
                  onClick={() => void handleForgotPassword()}
                  className="text-xs font-bold text-brand-blue underline hover:text-brand-blue-dark disabled:opacity-60"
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
                className="mt-1.5 block min-h-touch w-full rounded-control border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink focus:border-brand-blue"
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-base font-bold text-white transition hover:bg-brand-blue-dark disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
              {loading ? "Signing in..." : "Sign In"}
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

          <p className="mt-5 text-sm text-brand-ink-muted">
            Authenticated via Firebase Auth custom claims (
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">officer</code> /{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">admin</code>
            ) with{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              Authorization: Bearer &lt;token&gt;
            </code>
            . Staff accounts are provisioned by an administrator; self-service staff signup is disabled.
          </p>
        </section>
      </div>
    </div>
  );
}
