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
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { PERSONA_SUMMARIES } from "@/data/personaSummaries";
import {
  createDemoSessionForPersona,
  loadSavedLang,
  saveBorrowerSession,
} from "@/lib/api/borrowerSession";
import {
  mapPersonaToDemoUserId,
  realUserClient,
  saveAssistedSession,
} from "@/lib/api/userClient";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { AuthShell } from "@/components/auth/AuthShell";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "demo" ? "demo" : "mobile";

  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<"mobile" | "demo">(initialTab);
  const [mobile, setMobile] = useState("9876543210");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("123456");
  const [selectedPersona, setSelectedPersona] = useState("gig-rider");
  const [showAssisted, setShowAssisted] = useState(false);
  const [helperId, setHelperId] = useState("CSC-OD-104");
  const [centreCode, setCentreCode] = useState("CUTTACK-09");
  const [helperConsent, setHelperConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLang(loadSavedLang());
  }, []);

  const copy = getRedesignCopy(lang);

  async function applyAssistedIfEnabled() {
    if (!showAssisted) return;
    const h = helperId.trim();
    const c = centreCode.trim();
    if (h.length < 3 || c.length < 2 || !helperConsent) {
      throw new Error("Please enter Helper ID, Centre Code, and confirm user consent for Assisted Mode.");
    }
    const state = {
      active: true,
      helperId: h,
      centreCode: c,
      startedAt: new Date().toISOString(),
    };
    saveAssistedSession(state);
    try {
      await realUserClient.startAssist?.({ helperId: h, centreCode: c, lang });
    } catch {
      // Saved locally if offline
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    const digits = mobile.replace(/\D/g, "");
    if (digits.length !== 10) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    setError(null);
    setOtpSent(true);
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (otp.trim() !== "123456") {
      setError("Invalid OTP. For this demo use 123456.");
      return;
    }
    setLoading(true);
    try {
      saveBorrowerSession({
        userId: mapPersonaToDemoUserId(selectedPersona),
        fullName: "Abhishek",
        mobile: mobile.replace(/\D/g, ""),
        preferredLang: lang,
        personaRef: selectedPersona,
        authMode: "otp",
      });
      await applyAssistedIfEnabled();
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setLoading(true);
    try {
      createDemoSessionForPersona(selectedPersona, lang);
      await applyAssistedIfEnabled();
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
            setTab("mobile");
            setError(null);
          }}
          className={`min-h-touch rounded-lg px-3 py-2 text-sm font-bold transition ${
            tab === "mobile"
              ? "bg-brand-blue text-white shadow-sm"
              : "text-brand-blue hover:bg-brand-muted"
          }`}
        >
          {copy.auth.mobileTab}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("demo");
            setError(null);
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

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-control border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
        >
          {error}
        </div>
      )}

      {tab === "mobile" ? (
        <div className="mt-5 space-y-4">
          <form onSubmit={handleSendOtp} className="space-y-3">
            <label htmlFor="login-mobile" className="block text-sm font-bold text-brand-blue">
              {copy.auth.mobileLabel}
            </label>
            <div className="flex gap-2">
              <span className="inline-flex min-h-touch items-center rounded-control border-2 border-brand-blue/20 bg-brand-cream px-3.5 text-base font-extrabold text-brand-blue">
                {copy.auth.countryCode}
              </span>
              <input
                id="login-mobile"
                type="tel"
                inputMode="numeric"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder={copy.auth.mobilePlaceholder}
                className="min-h-touch flex-1 rounded-control border-2 border-brand-blue/25 bg-white px-4 py-2 text-base font-semibold text-brand-ink"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control border-2 border-brand-blue bg-white px-5 py-3 text-base font-extrabold text-brand-blue hover:bg-brand-cream"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              {copy.auth.sendOtp}
            </button>
          </form>

          {otpSent && (
            <form onSubmit={handleVerifyOtp} className="space-y-3 rounded-control border border-brand-blue/15 bg-brand-cream p-4">
              <div className="flex items-center justify-between">
                <label htmlFor="login-otp" className="text-sm font-bold text-brand-blue">
                  {copy.auth.otpLabel}
                </label>
                <span className="text-xs font-semibold text-brand-ink-muted">{copy.auth.otpHint}</span>
              </div>
              <input
                id="login-otp"
                type="text"
                inputMode="numeric"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-white px-4 py-2 text-base font-bold tracking-widest text-brand-ink"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {copy.auth.verifyContinue}
              </button>
            </form>
          )}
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
