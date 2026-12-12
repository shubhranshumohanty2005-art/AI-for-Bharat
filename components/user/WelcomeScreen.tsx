"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  User,
  UserCheck,
} from "lucide-react";
import { PERSONA_SUMMARIES } from "@/data/personaSummaries";
import { LANGS, type Lang, type SimulateFailureMode } from "@/lib/contracts";
import { type AssistedSessionState } from "@/lib/api/userClient";
import { formatFirebaseAuthError } from "@/lib/firebase/errors";
import { getUiExtras, t } from "@/lib/i18n/ui";
import { useOptionalAuth } from "@/components/auth/AuthProvider";

const AssistedModePanel = dynamic(
  () =>
    import("@/components/user/AssistedModePanel").then(
      (mod) => mod.AssistedModePanel
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-live="polite"
        className="h-36 rounded-card border border-brand-blue/15 bg-brand-surface p-5 motion-safe:animate-pulse dark:border-sky-300/20"
      />
    ),
  }
);

export interface WelcomeScreenProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  selectedPersonaId: string;
  onSelectPersona: (personaId: string) => void;
  simulateMode?: SimulateFailureMode;
  onSimulateModeChange?: (mode: SimulateFailureMode) => void;
  authenticatedUserId: string | null;
  onAuthenticate: (userId: string, contact: string) => void;
  assistedSession: AssistedSessionState | null;
  onStartAssisted: (session: AssistedSessionState) => void;
  onContinue: () => void;
}

const SIMULATE_MODES: readonly SimulateFailureMode[] = [
  "none",
  "groq_fail",
  "nvidia_fail",
  "both_fail",
];

export function WelcomeScreen({
  lang,
  onLangChange,
  selectedPersonaId,
  onSelectPersona,
  simulateMode = "none",
  onSimulateModeChange,
  authenticatedUserId,
  onAuthenticate,
  assistedSession,
  onStartAssisted,
  onContinue,
}: WelcomeScreenProps) {
  const ui = getUiExtras(lang);
  const authCtx = useOptionalAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showAssistedForm, setShowAssistedForm] = useState(false);

  async function signInWithFirebase(targetEmail: string, targetPassword: string) {
    if (authCtx) {
      const user = await authCtx.signIn(targetEmail, targetPassword);
      return user.uid;
    }
    try {
      const [{ signInWithEmailAndPassword }, { getFirebaseAuth }] =
        await Promise.all([
          import("firebase/auth"),
          import("@/lib/firebase/client"),
        ]);
      const cred = await signInWithEmailAndPassword(
        getFirebaseAuth(),
        targetEmail.trim(),
        targetPassword
      );
      return cred.user.uid;
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, "Firebase sign-in failed."));
    }
  }

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetMessage(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setAuthError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const uid = await signInWithFirebase(trimmedEmail, password);
      onAuthenticate(uid, trimmedEmail);
      onContinue();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setAuthError(null);
    setResetMessage(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setAuthError("Please enter your email address first to reset your password.");
      return;
    }
    setResetLoading(true);
    try {
      if (authCtx) {
        await authCtx.sendPasswordReset(trimmedEmail);
      } else {
        const [{ sendPasswordResetEmail }, { getFirebaseAuth }] =
          await Promise.all([
            import("firebase/auth"),
            import("@/lib/firebase/client"),
          ]);
        await sendPasswordResetEmail(getFirebaseAuth(), trimmedEmail);
      }
      setResetMessage(`Password reset email sent to ${trimmedEmail}.`);
    } catch (err) {
      setAuthError(
        formatFirebaseAuthError(err, "Unable to send password reset email.")
      );
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
        <h1 className="text-2xl font-extrabold text-brand-heading">
          {t(lang, "welcome.title")}
        </h1>
        <p className="mt-2 text-base text-brand-ink-muted">
          {t(lang, "welcome.subtitle")}
        </p>

        {/* Assisted Mode Entry */}
        {!assistedSession?.active && !showAssistedForm && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-status-warning/40 bg-brand-saffron-light p-3.5">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-brand-ink">
              <UserCheck
                className="h-5 w-5 shrink-0 text-brand-heading"
                aria-hidden="true"
              />
              <span>{ui.assisted.entryDesc}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowAssistedForm(true)}
              className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control bg-brand-saffron px-4 py-2 text-sm font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white"
            >
              <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{ui.assisted.openButton}</span>
            </button>
          </div>
        )}
      </section>

      {showAssistedForm && !assistedSession?.active && (
        <AssistedModePanel
          lang={lang}
          onStart={(session) => {
            onStartAssisted(session);
            setShowAssistedForm(false);
          }}
          onCancel={() => setShowAssistedForm(false)}
        />
      )}

      {/* 1. Language Selection */}
      <section
        aria-labelledby="lang-select-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <h2
          id="lang-select-heading"
          className="flex items-center gap-2 text-lg font-extrabold text-brand-heading"
        >
          <Globe className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t(lang, "lang.select")}</span>
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {LANGS.map((code) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => onLangChange(code)}
                aria-pressed={active}
                className={`flex min-h-touch items-center justify-between rounded-control border-2 px-4 py-3 text-base font-extrabold transition-colors ${
                  active
                    ? "border-brand-blue bg-brand-blue text-white"
                    : "border-brand-blue/25 bg-brand-cream text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
                }`}
              >
                <span>{ui.languageButtons[code]}</span>
                {active && <CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. All 8 Cash-Flow Reference Profiles */}
      <section
        aria-labelledby="persona-select-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <h2
          id="persona-select-heading"
          className="flex items-center gap-2 text-lg font-extrabold text-brand-heading"
        >
          <User className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{ui.welcome.choosePersona}</span>
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PERSONA_SUMMARIES.map((persona) => {
            const selected = persona.ref === selectedPersonaId;
            const isInconsistent = persona.ref === "inconsistent-data";
            return (
              <button
                key={persona.ref}
                type="button"
                onClick={() => onSelectPersona(persona.ref)}
                aria-pressed={selected}
                className={`flex min-h-touch flex-col items-start gap-1 rounded-control border-2 p-3.5 text-left transition-colors ${
                  selected
                    ? "border-brand-blue bg-brand-blue/10 ring-2 ring-brand-saffron dark:border-sky-400 dark:bg-sky-400/10"
                    : "border-brand-blue/20 bg-brand-cream hover:bg-brand-muted dark:border-sky-300/20"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-base font-extrabold text-brand-heading">
                    {persona.name}
                  </span>
                  {selected && (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span className="text-sm font-semibold text-brand-ink">
                  {persona.occupation}
                </span>
                <span className="text-xs text-brand-ink-muted">
                  {persona.location} · {persona.monthsInActivity}m · ₹
                  {persona.requestedLoanAmountInr.toLocaleString("en-IN")} ·{" "}
                  {persona.bureauScenario}
                </span>
                {isInconsistent && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-control bg-status-warning-bg px-2 py-0.5 text-xs font-bold text-status-warning">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{ui.welcome.f5DrillTag}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Dev Failure Simulation Selector */}
        {onSimulateModeChange && (
          <div className="mt-4 rounded-control border border-brand-blue/15 bg-brand-cream p-3.5 dark:border-sky-300/20">
            <label
              htmlFor="simulate-failure-select"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-extrabold text-brand-heading"
            >
              <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{ui.welcome.simulateAiLabel}</span>
            </label>
            <select
              id="simulate-failure-select"
              value={simulateMode}
              onChange={(e) =>
                onSimulateModeChange(e.target.value as SimulateFailureMode)
              }
              className="min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm font-semibold text-brand-ink dark:border-sky-300/25"
            >
              {SIMULATE_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {ui.welcome.simulateOptions[mode]}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* 3. Firebase Email/Password Sign-In */}
      <section
        aria-labelledby="firebase-login-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <h2
          id="firebase-login-heading"
          className="flex items-center gap-2 text-lg font-extrabold text-brand-heading"
        >
          <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>3. Sign In with Firebase Account</span>
        </h2>

        {authenticatedUserId ? (
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-2 rounded-control border border-status-success bg-status-success-bg px-4 py-3 font-bold text-status-success">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {ui.welcome.loggedInAs}: {authenticatedUserId}
              </span>
            </div>
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3.5 text-base font-extrabold text-white hover:bg-brand-blue-dark"
            >
              <span>{ui.welcome.continueToConsent}</span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <form onSubmit={handleEmailSignIn} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="welcome-email-input"
                    className="mb-1 block text-sm font-bold text-brand-heading"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="welcome-email-input"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="min-h-touch w-full rounded-control border-2 border-brand-blue/30 bg-brand-cream py-2 pl-9 pr-3 text-base font-semibold text-brand-ink dark:border-sky-300/25"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="welcome-password-input"
                      className="block text-sm font-bold text-brand-heading"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      disabled={resetLoading || loading}
                      onClick={() => void handleForgotPassword()}
                      className="text-xs font-extrabold text-brand-heading underline disabled:opacity-60"
                    >
                      {resetLoading ? "Sending..." : "Forgot Password?"}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="welcome-password-input"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="min-h-touch w-full rounded-control border-2 border-brand-blue/30 bg-brand-cream py-2 pl-9 pr-3 text-base font-semibold text-brand-ink dark:border-sky-300/25"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-touch min-w-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-base font-bold text-white hover:bg-brand-blue-dark disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <span>Sign In &amp; Continue</span>
              </button>
            </form>

            {authError && (
              <p
                role="alert"
                className="rounded-control border border-status-danger bg-status-danger-bg px-3 py-2 text-sm font-bold text-status-danger"
              >
                {authError}
              </p>
            )}

            {resetMessage && (
              <p
                role="status"
                className="rounded-control border border-status-success bg-status-success-bg px-3 py-2 text-sm font-bold text-status-success"
              >
                {resetMessage}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
