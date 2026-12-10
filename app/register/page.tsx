"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, UserPlus } from "lucide-react";
import { LANGS, type Lang } from "@/lib/contracts";
import {
  categoryToPersonaRef,
  loadSavedLang,
  saveBorrowerSession,
  type BorrowerCategory,
} from "@/lib/api/borrowerSession";
import { mapPersonaToDemoUserId } from "@/lib/api/userClient";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { AuthShell } from "@/components/auth/AuthShell";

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
  const [lang, setLang] = useState<Lang>("en");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [preferredLang, setPreferredLang] = useState<Lang>("en");
  const [category, setCategory] = useState<BorrowerCategory>("gig_worker");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadSavedLang();
    setLang(saved);
    setPreferredLang(saved);
  }, []);

  const copy = getRedesignCopy(lang);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = fullName.trim();
    const digits = mobile.replace(/\D/g, "");
    if (trimmedName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (digits.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setLoading(true);
    const personaRef = categoryToPersonaRef(category);
    saveBorrowerSession({
      userId: mapPersonaToDemoUserId(personaRef),
      fullName: trimmedName,
      mobile: digits,
      preferredLang,
      userCategory: category,
      personaRef,
      authMode: "registered",
    });
    router.push("/dashboard");
  }

  return (
    <AuthShell lang={lang} onLangChange={setLang}>
      <h2 className="text-2xl font-black text-brand-blue">{copy.auth.registerHeading}</h2>
      <p className="mt-1 text-sm text-brand-ink-muted">{copy.auth.registerSubtitle}</p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-control border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="reg-fullname" className="block text-sm font-bold text-brand-blue">
            {copy.auth.fullNameLabel}
          </label>
          <input
            id="reg-fullname"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={copy.auth.fullNamePlaceholder}
            className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-white px-4 py-2 text-base font-semibold text-brand-ink"
          />
        </div>

        <div>
          <label htmlFor="reg-mobile" className="block text-sm font-bold text-brand-blue">
            {copy.auth.mobileLabel}
          </label>
          <div className="mt-1 flex gap-2">
            <span className="inline-flex min-h-touch items-center rounded-control border-2 border-brand-blue/20 bg-brand-cream px-3.5 text-base font-extrabold text-brand-blue">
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
              className="min-h-touch flex-1 rounded-control border-2 border-brand-blue/25 bg-white px-4 py-2 text-base font-semibold text-brand-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-lang" className="block text-sm font-bold text-brand-blue">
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
              className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-white px-3.5 py-2 text-sm font-bold text-brand-ink"
            >
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {l === "en" ? "English" : l === "hi" ? "हिन्दी (Hindi)" : "ଓଡ଼ିଆ (Odia)"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reg-category" className="block text-sm font-bold text-brand-blue">
              {copy.auth.categoryLabel}
            </label>
            <select
              id="reg-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as BorrowerCategory)}
              className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-white px-3.5 py-2 text-sm font-bold text-brand-ink"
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
          disabled={loading}
          className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          <span>{copy.auth.createAccountBtn}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-brand-ink-muted">
        {copy.auth.alreadyAccountPrompt}{" "}
        <Link href="/login" className="font-extrabold text-brand-blue underline">
          {copy.auth.loginHereText}
        </Link>
      </p>
    </AuthShell>
  );
}
