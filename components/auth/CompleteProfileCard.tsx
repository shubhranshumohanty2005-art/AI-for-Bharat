"use client";

import React, { useState } from "react";
import { ArrowRight, Loader2, LogOut, ShieldCheck, UserCheck } from "lucide-react";
import { LANGS, type Lang } from "@/lib/contracts";
import {
  categoryToPersonaRef,
  saveUiPreferences,
  type BorrowerCategory,
} from "@/lib/api/borrowerSession";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";
import { useAuth } from "@/components/auth/AuthProvider";

const CATEGORIES: readonly BorrowerCategory[] = [
  "farmer",
  "student",
  "vendor",
  "gig_worker",
  "shg_member",
  "other",
];

function normalizeCategory(
  raw: string | null | undefined
): BorrowerCategory | "" {
  if (raw && (CATEGORIES as readonly string[]).includes(raw)) {
    return raw as BorrowerCategory;
  }
  return "";
}

export function CompleteProfileCard({
  lang,
  onLangChange,
  onSignOut,
}: {
  lang: Lang;
  onLangChange: (nextLang: Lang) => void;
  onSignOut: () => void;
}) {
  const { user, profile, getIdToken, refreshProfile } = useAuth();
  const [preferredLang, setPreferredLang] = useState<Lang>(
    profile?.preferredLang ?? lang
  );
  const [category, setCategory] = useState<BorrowerCategory | "">(
    normalizeCategory(profile?.userCategory)
  );
  const [mobile, setMobile] = useState<string>(profile?.mobile ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLocaleLoaded(preferredLang);
  const copy = getRedesignCopy(preferredLang);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const digits = mobile.replace(/\D/g, "");
    if (digits.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!category) {
      setError(copy.auth.completeProfileCategoryError);
      return;
    }

    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Please sign in again before saving your profile.");
      }
      const personaRef = categoryToPersonaRef(category);
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: profile?.fullName ?? user?.displayName ?? null,
          mobile: digits,
          preferredLang,
          userCategory: category,
          personaRef,
        }),
      });
      if (!res.ok) {
        throw new Error(`Unable to save profile (HTTP ${res.status}).`);
      }

      saveUiPreferences({
        preferredLang,
        userCategory: category,
        personaRef,
      });
      onLangChange(preferredLang);
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4 py-10 text-brand-ink">
      <div className="w-full max-w-lg rounded-card border-2 border-brand-blue/20 bg-brand-surface p-6 shadow-md dark:border-sky-300/25 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-blue text-white">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-black text-brand-heading">
                {copy.auth.completeProfileTitle}
              </h1>
              <p className="mt-0.5 text-sm text-brand-ink-muted">
                {copy.auth.completeProfileSubtitle}
              </p>
            </div>
          </div>
        </div>

        {(profile?.email || user?.email) && (
          <div className="mt-4 flex items-center gap-2 rounded-control border border-brand-blue/15 bg-brand-cream px-3.5 py-2 text-xs font-semibold text-brand-heading dark:border-sky-300/20">
            <ShieldCheck className="h-4 w-4 shrink-0 text-status-success" aria-hidden="true" />
            <span>
              Google account: <strong>{profile?.email ?? user?.email}</strong>
            </span>
          </div>
        )}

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
            <label
              htmlFor="complete-mobile"
              className="block text-sm font-bold text-brand-heading"
            >
              {copy.auth.mobileLabel}
            </label>
            <div className="mt-1 flex gap-2">
              <span className="inline-flex min-h-touch items-center rounded-control border-2 border-brand-blue/20 bg-brand-cream px-3.5 text-base font-extrabold text-brand-heading dark:border-sky-300/25">
                +91
              </span>
              <input
                id="complete-mobile"
                type="tel"
                inputMode="numeric"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="9876543210"
                className="min-h-touch flex-1 rounded-control border-2 border-brand-blue/25 bg-brand-surface px-4 py-2 text-base font-semibold text-brand-ink dark:border-sky-300/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="complete-lang"
                className="block text-sm font-bold text-brand-heading"
              >
                {copy.auth.preferredLangLabel}
              </label>
              <select
                id="complete-lang"
                value={preferredLang}
                onChange={(e) => {
                  const next = e.target.value as Lang;
                  setPreferredLang(next);
                }}
                className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
              >
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {l === "en"
                      ? "English"
                      : l === "hi"
                        ? "हिन्दी (Hindi)"
                        : "ଓଡ଼ିଆ (Odia)"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="complete-category"
                className="block text-sm font-bold text-brand-heading"
              >
                {copy.auth.categoryLabel}
              </label>
              <select
                id="complete-category"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value as BorrowerCategory | "")}
                className="mt-1 min-h-touch w-full rounded-control border-2 border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
              >
                <option value="" disabled>
                  {copy.auth.completeProfileSelectCategory}
                </option>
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
            disabled={saving}
            className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {saving
                ? copy.auth.completeProfileSaving
                : copy.auth.completeProfileSaveBtn}
            </span>
          </button>
        </form>

        <div className="mt-4 flex justify-end border-t border-brand-blue/10 pt-3 dark:border-sky-300/15">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-touch items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-bold text-brand-ink-muted hover:text-brand-heading"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.dashboard.sidebar.logout}
          </button>
        </div>
      </div>
    </div>
  );
}
