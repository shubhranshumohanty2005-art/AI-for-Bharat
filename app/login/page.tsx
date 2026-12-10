"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { PERSONA_SUMMARIES } from "@/data/personaSummaries";
import {
  DEMO_BORROWER_PASSWORD,
  getDemoEmailForPersona,
  loadSavedLang,
  saveUiPreferences,
} from "@/lib/api/borrowerSession";
import {
  realUserClient,
  saveAssistedSession,
} from "@/lib/api/userClient";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { AuthShell } from "@/components/auth/AuthShell";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleAuthDivider, GoogleButton } from "@/components/auth/GoogleButton";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "demo" ? "demo" : "signin";
  const {
    signIn,
    signInWithGoogle,
    sendPasswordReset,
    refreshProfile,
    pendingGoogleLink,
    googleRedirectResult,
    consumeGoogleRedirectResult,
    error: authError,
  } = useAuth();

  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<"signin" | "demo">(initialTab);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedPersona, setSelectedPersona] = useState("gig-rider");
  const [showAssisted, setShowAssisted] = useState(false);
  const [helperId, setHelperId] = useState("CSC-OD-104");
  const [centreCode, setCentreCode] = useState("CUTTACK-09");
  const [helperConsent, setHelperConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLang(loadSavedLang());
  }, []);

  useEffect(() => {
    if (!googleRedirectResult) return;
    consumeGoogleRedirectResult();
    if (googleRedirectResult.role === "admin") {
      router.push("/admin/dashboard");
    } else if (googleRedirectResult.role === "officer") {
      router.push("/officer/dashboard");
    } else {
      router.push("/dashboard");
    }
  }, [googleRedirectResult, consumeGoogleRedirectResult, router]);

  useEffect(() => {
    if (pendingGoogleLink?.email && !email) {
      setEmail(pendingGoogleLink.email);
    }
  }, [pendingGoogleLink, email]);

  const copy = getRedesignCopy(lang);

  function validateAssistedIfEnabled(): { helperId: string; centreCode: string } | null {
    if (!showAssisted) return null;
    const h = helperId.trim();
    const c = centreCode.trim();
    if (h.length < 3 || c.length < 2 || !helperConsent) {
      throw new Error(
        "Please enter Helper ID, Centre Code, and confirm user consent for Assisted Mode."
      );
    }
    return { helperId: h, centreCode: c };
  }

  async function applyAssistedAfterSignIn(
    validated: { helperId: string; centreCode: string } | null
  ) {
    if (!validated) return;
    const state = {
      active: true,
      helperId: validated.helperId,
      centreCode: validated.centreCode,
      startedAt: new Date().toISOString(),
    };
    saveAssistedSession(state);
    try {
      await realUserClient.startAssist?.({
        helperId: validated.helperId,
        centreCode: validated.centreCode,
        lang,
      });
    } catch {
      // Saved locally if offline
    }
  }

  async function handleEmailSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResetSuccess(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const assistedConfig = validateAssistedIfEnabled();
      await signIn(trimmedEmail, password);
      saveUiPreferences({ preferredLang: lang });
      await applyAssistedAfterSignIn(assistedConfig);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setResetSuccess(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter your email address above first to reset your password.");
      return;
    }
    setResetLoading(true);
    try {
      await sendPasswordReset(trimmedEmail);
      setResetSuccess(
        `Password reset email sent to ${trimmedEmail}. Please check your inbox.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send password reset email."
      );
    } finally {
      setResetLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setResetSuccess(null);
    let assistedConfig: { helperId: string; centreCode: string } | null = null;
    try {
      assistedConfig = validateAssistedIfEnabled();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assisted mode validation failed.");
      return;
    }

    setGoogleLoading(true);
    try {
      const outcome = await signInWithGoogle({ preferredLang: lang });
      if (!outcome) return;
      saveUiPreferences({
        preferredLang: outcome.profile?.preferredLang ?? lang,
        personaRef: outcome.profile?.personaRef ?? undefined,
      });
      await applyAssistedAfterSignIn(assistedConfig);
      if (outcome.role === "admin") {
        router.push("/admin/dashboard");
      } else if (outcome.role === "officer") {
        router.push("/officer/dashboard");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setResetSuccess(null);
    setLoading(true);
    try {
      const assistedConfig = validateAssistedIfEnabled();
      const demoEmail = getDemoEmailForPersona(selectedPersona);
      const signedInUser = await signIn(demoEmail, DEMO_BORROWER_PASSWORD);

      const idToken = await signedInUser.getIdToken();
      if (idToken) {
        await fetch("/api/auth/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            personaRef: selectedPersona,
            preferredLang: lang,
          }),
        }).catch(() => null);
        await refreshProfile().catch(() => null);
      }

      saveUiPreferences({
        preferredLang: lang,
        personaRef: selectedPersona,
      });
      await applyAssistedAfterSignIn(assistedConfig);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell lang={lang} onLangChange={setLang}>
      <h2 className="text-2xl font-black text-brand-blue">{copy.auth.loginHeading}</h2>
      <p className="mt-1 text-sm text-brand-ink-muted">{copy.auth.loginSubtitle}</p>

      {/* Tabs */}
      <div className="mt-5 grid grid-cols-2 gap-2 rounded-control bg-brand-cream p-1">
        <button
          type="button"
          onClick={() => {
            setTab("signin");
            setError(null);
            setResetSuccess(null);
          }}
          className={`min-h-touch rounded-lg px-3 py-2 text-sm font-bold transition ${
            tab === "signin"
              ? "bg-brand-blue text-white shadow-sm"
              : "text-brand-blue hover:bg-brand-muted"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("demo");
            setError(null);
            setResetSuccess(null);
          }}
          className={`min-h-touch rounded-lg px-3 py-2 text-sm font-bold transition ${
            tab === "demo"
              ? "bg-brand-blue text-white shadow-sm"
              : "text-brand-blue hover:bg-brand-muted"
          }`}
        >
          {copy.auth.demoTab}
        </button>
      </div>

      {(error || authError) && (
        <div
          role="alert"
          className="mt-4 rounded-control border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
        >
          {error ?? authError}
        </div>
      )}

      {pendingGoogleLink && (
        <div
          role="status"
          className="mt-4 rounded-control border border-brand-saffron-dark/40 bg-brand-saffron-light/60 px-4 py-3 text-xs font-bold text-brand-blue-dark"
        >
          {copy.auth.linkGoogleBanner}
        </div>
      )}

      {resetSuccess && (
        <div
          role="status"
          className="mt-4 rounded-control border border-status-success bg-status-success-bg px-4 py-3 text-sm font-bold text-status-success"
        >
          {resetSuccess}
        </div>
      )}

      {tab === "signin" ? (
        <div className="mt-5">
          <GoogleButton
            lang={lang}
            variant="continue"
            loading={googleLoading}
            disabled={loading || resetLoading}
            onClick={() => void handleGoogleSignIn()}
          />
          <GoogleAuthDivider lang={lang} />
          <form onSubmit={handleEmailSignIn} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-bold text-brand-blue">
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-white py-2 pl-10 pr-4 text-base font-semibold text-brand-ink"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="login-password" className="block text-sm font-bold text-brand-blue">
                Password
              </label>
              <button
                type="button"
                disabled={resetLoading}
                onClick={() => void handleForgotPassword()}
                className="text-xs font-extrabold text-brand-blue underline hover:text-brand-blue-dark disabled:opacity-60"
              >
                {resetLoading ? "Sending reset..." : "Forgot Password?"}
              </button>
            </div>
            <div className="relative mt-1">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted"
                aria-hidden="true"
              />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-white py-2 pl-10 pr-4 text-base font-semibold text-brand-ink"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            <span>Sign In</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
        </div>
      ) : (
        <div className="mt-5 space-y-4 rounded-control border border-brand-saffron-dark/40 bg-brand-saffron-light/40 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-blue">
              <FlaskConical className="h-4 w-4 text-brand-saffron-dark" aria-hidden="true" />
              {copy.auth.demoHeading}
            </span>
            <span className="rounded bg-brand-saffron px-2 py-0.5 text-xs font-black text-brand-blue-dark">
              {copy.auth.demoLabel}
            </span>
          </div>

          <div>
            <label htmlFor="demo-persona-select" className="block text-sm font-bold text-brand-blue">
              {copy.auth.demoPersonaLabel}
            </label>
            <select
              id="demo-persona-select"
              value={selectedPersona}
              onChange={(e) => setSelectedPersona(e.target.value)}
              className="mt-1.5 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-white px-3.5 py-2 text-sm font-bold text-brand-ink"
            >
              {PERSONA_SUMMARIES.map((p) => (
                <option key={p.ref} value={p.ref}>
                  {p.name} — {p.occupation} ({p.bureauScenario})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs font-medium text-brand-ink-muted">
              Signs into seeded Firebase Auth account:{" "}
              <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px]">
                {getDemoEmailForPersona(selectedPersona)}
              </code>
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleDemoLogin()}
            className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {copy.auth.demoLoginBtn}
          </button>
        </div>
      )}

      {/* Assisted Mode */}
      <div className="mt-5 rounded-control border border-brand-blue/15 bg-brand-cream p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-bold text-brand-blue">
            <UserCheck className="h-4 w-4 text-brand-saffron-dark" aria-hidden="true" />
            {copy.auth.assistedPrompt}
          </span>
          <button
            type="button"
            onClick={() => setShowAssisted((s) => !s)}
            aria-expanded={showAssisted}
            className="text-xs font-extrabold text-brand-blue underline"
          >
            {showAssisted ? "Hide" : copy.auth.assistedBtn}
          </button>
        </div>
        {showAssisted && (
          <div className="mt-3 space-y-3 border-t border-brand-blue/10 pt-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                aria-label="Helper ID"
                value={helperId}
                onChange={(e) => setHelperId(e.target.value)}
                placeholder="Helper ID (CSC-OD-104)"
                className="min-h-touch rounded-control border border-brand-blue/25 bg-white px-3 py-2 text-sm font-semibold"
              />
              <input
                type="text"
                aria-label="Centre Code"
                value={centreCode}
                onChange={(e) => setCentreCode(e.target.value)}
                placeholder="Centre Code (CUTTACK-09)"
                className="min-h-touch rounded-control border border-brand-blue/25 bg-white px-3 py-2 text-sm font-semibold"
              />
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 text-xs font-semibold text-brand-ink">
              <input
                type="checkbox"
                checked={helperConsent}
                onChange={(e) => setHelperConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-brand-blue"
              />
              <span>
                User consents to Assisted Mode. Helper gets zero wider data access than the user.
              </span>
            </label>
          </div>
        )}
      </div>

      <p className="mt-5 text-center text-sm text-brand-ink-muted">
        {copy.auth.registerLinkPrompt}{" "}
        <Link href="/register" className="font-extrabold text-brand-blue underline">
          {copy.auth.registerLinkText}
        </Link>
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-control border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-slate-600">
          <ShieldCheck className="h-4 w-4 text-brand-blue" aria-hidden="true" />
          {copy.auth.officerSeparateNote}
        </span>
        <Link href="/officer/login" className="inline-flex items-center gap-1 font-extrabold text-brand-blue underline">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.auth.officerLinkText}
        </Link>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-brand-cream" />}>
      <LoginFormInner />
    </Suspense>
  );
}
