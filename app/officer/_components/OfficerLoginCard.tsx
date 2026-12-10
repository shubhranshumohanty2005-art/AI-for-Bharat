"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, KeyRound, UserCheck, Lock } from "lucide-react";
import {
  DEMO_ADMIN_SESSION,
  DEMO_OFFICER_SESSION,
  loginOfficerWithCredentials,
  saveOfficerSession,
  type OfficerPortalRole,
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
  const [email, setEmail] = useState("officer@creditsetu.demo");
  const [password, setPassword] = useState("demo-officer-2026");
  const [roleHint, setRoleHint] = useState<OfficerPortalRole>("officer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await loginOfficerWithCredentials({
        email,
        password,
        roleHint,
      });
      onSignedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleDemoLogin(preset: OfficerSession) {
    setError(null);
    saveOfficerSession(preset);
    onSignedIn(preset);
  }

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

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-control border border-red-300 bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger"
            >
              {error}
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
                placeholder="officer@creditsetu.demo"
              />
            </div>

            <div>
              <label
                htmlFor="officer-password"
                className="block text-sm font-semibold text-brand-ink"
              >
                Password
              </label>
              <input
                id="officer-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 block min-h-touch w-full rounded-control border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink focus:border-brand-blue"
                placeholder="Enter password"
              />
            </div>

            <div>
              <label
                htmlFor="officer-role-hint"
                className="block text-sm font-semibold text-brand-ink"
              >
                Portal Role (Demo Session)
              </label>
              <select
                id="officer-role-hint"
                value={roleHint}
                onChange={(e) =>
                  setRoleHint(e.target.value as OfficerPortalRole)
                }
                className="mt-1.5 block min-h-touch w-full rounded-control border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink focus:border-brand-blue"
              >
                <option value="officer">Credit Officer (Queue &amp; Decisions)</option>
                <option value="admin">Compliance Admin (Masked Audit Log)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-base font-bold text-white transition hover:bg-brand-blue-dark disabled:opacity-60"
            >
              <Lock className="h-5 w-5" aria-hidden="true" />
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-sm font-semibold text-brand-ink-muted">
              DEMO_MODE Quick Access
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleDemoLogin(DEMO_OFFICER_SESSION)}
              className="flex min-h-touch items-center justify-center gap-2 rounded-control border-2 border-brand-saffron bg-brand-saffron-light px-4 py-3 text-base font-bold text-brand-blue-dark transition hover:bg-amber-200"
            >
              <UserCheck className="h-5 w-5" aria-hidden="true" />
              Demo Officer
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin(DEMO_ADMIN_SESSION)}
              className="flex min-h-touch items-center justify-center gap-2 rounded-control border-2 border-brand-blue bg-white px-4 py-3 text-base font-bold text-brand-blue transition hover:bg-brand-blue/5"
            >
              <KeyRound className="h-5 w-5" aria-hidden="true" />
              Demo Admin
            </button>
          </div>

          <p className="mt-4 text-sm text-brand-ink-muted">
            Demo sessions send <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">x-demo-user</code> and{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">x-demo-role</code> headers when{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">DEMO_MODE=true</code>. No raw borrower PII is exposed.
          </p>
        </section>
      </div>
    </div>
  );
}
