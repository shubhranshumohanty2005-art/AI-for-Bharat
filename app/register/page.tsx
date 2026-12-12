"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Lock, Mail, UserPlus } from "lucide-react";
import { LANGS, type Lang } from "@/lib/contracts";
import {
  categoryToPersonaRef,
  loadSavedLang,
  saveUiPreferences,
  type BorrowerCategory,
} from "@/lib/api/borrowerSession";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";
import { AuthShell } from "@/components/auth/AuthShell";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleAuthDivider, GoogleButton } from "@/components/auth/GoogleButton";

const CATEGORIES: readonly BorrowerCategory[] = [
  "farmer",
  "student",
  "vendor",
  "gig_worker",
  "shg_member",
  "other",
];

export default function RegisterPage() {
  const router = useRouter();
  const {
    signUp,
    signInWithGoogle,
    googleRedirectResult,
    consumeGoogleRedirectResult,
    error: authError,
  } = useAuth();
  const [lang, setLang] = useState<Lang>("en");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [preferredLang, setPreferredLang] = useState<Lang>("en");
  const [category, setCategory] = useState<BorrowerCategory>("gig_worker");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadSavedLang();
    setLang(saved);
    setPreferredLang(saved);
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

  useLocaleLoaded(lang);
  const copy = getRedesignCopy(lang);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const digits = mobile.replace(/\D/g, "");

    if (trimmedName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (digits.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    try {
      const personaRef = categoryToPersonaRef(category);
      await signUp({
        email: trimmedEmail,
        password,
        fullName: trimmedName,
        mobile: digits,
        preferredLang,
        userCategory: category,
        personaRef,
      });
      saveUiPreferences({
        preferredLang,
        userCategory: category,
        personaRef,
      });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignUp() {
    setError(null);
    setGoogleLoading(true);
    try {
      const outcome = await signInWithGoogle({ preferredLang });
      if (!outcome) return;
      saveUiPreferences({
        preferredLang: outcome.profile?.preferredLang ?? preferredLang,
        userCategory:
          (outcome.profile?.userCategory as BorrowerCategory | null) ??
          undefined,
        personaRef: outcome.profile?.personaRef ?? undefined,
      });
      if (outcome.role === "admin") {
        router.push("/admin/dashboard");
      } else if (outcome.role === "officer") {
        router.push("/officer/dashboard");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-up failed.");
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <AuthShell lang={lang} onLangChange={setLang}>
      <h2 className="text-2xl font-black text-brand-heading">{copy.auth.registerHeading}</h2>
      <p className="mt-1 text-sm text-brand-ink-muted">{copy.auth.registerSubtitle}</p>

      {(error || authError) && (
        <div
          role="alert"
          className="mt-4 rounded-control border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
        >
          {error ?? authError}
        </div>
      )}

      <div className="mt-5">
        <GoogleButton
          lang={lang}
          variant="signup"
          loading={googleLoading}
          disabled={loading}
          onClick={() => void handleGoogleSignUp()}
        />
        <GoogleAuthDivider lang={lang} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reg-fullname" className="block text-sm font-bold text-brand-heading">
            {copy.auth.fullNameLabel}
          </label>
          <input
            id="reg-fullname"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={copy.auth.fullNamePlaceholder}
            className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface px-4 py-2 text-base font-semibold text-brand-ink dark:border-sky-300/25"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-sm font-bold text-brand-heading">
            Email Address
          </label>
          <div className="relative mt-1">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted"
              aria-hidden="true"
            />
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface py-2 pl-10 pr-4 text-base font-semibold text-brand-ink dark:border-sky-300/25"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-sm font-bold text-brand-heading">
            Password (min 6 characters)
          </label>
          <div className="relative mt-1">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted"
              aria-hidden="true"
            />
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
              className="min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface py-2 pl-10 pr-4 text-base font-semibold text-brand-ink dark:border-sky-300/25"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-mobile" className="block text-sm font-bold text-brand-heading">
            {copy.auth.mobileLabel}
          </label>
          <div className="mt-1 flex gap-2">
            <span className="inline-flex min-h-touch items-center rounded-control border-2 border-brand-blue/20 bg-brand-cream px-3.5 text-base font-extrabold text-brand-heading dark:border-sky-300/25">
              +91
            </span>
            <input
              id="reg-mobile"
              type="tel"
              inputMode="numeric"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="9876543210"
              className="min-h-touch min-w-0 flex-1 rounded-control border-2 border-brand-blue/25 bg-brand-surface px-4 py-2 text-base font-semibold text-brand-ink dark:border-sky-300/25"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-lang" className="block text-sm font-bold text-brand-heading">
              {copy.auth.preferredLangLabel}
            </label>
            <select
              id="reg-lang"
              value={preferredLang}
              onChange={(e) => {
                const next = e.target.value as Lang;
                setPreferredLang(next);
                setLang(next);
              }}
              className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            >
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {l === "en" ? "English" : l === "hi" ? "हिन्दी (Hindi)" : "ଓଡ଼ିଆ (Odia)"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reg-category" className="block text-sm font-bold text-brand-heading">
              {copy.auth.categoryLabel}
            </label>
            <select
              id="reg-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as BorrowerCategory)}
              className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {copy.auth.categories[c]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          <span>{copy.auth.createAccountBtn}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-brand-ink-muted">
        {copy.auth.alreadyAccountPrompt}{" "}
        <Link href="/login" className="font-extrabold text-brand-heading underline">
          {copy.auth.loginHereText}
        </Link>
      </p>
    </AuthShell>
  );
}
