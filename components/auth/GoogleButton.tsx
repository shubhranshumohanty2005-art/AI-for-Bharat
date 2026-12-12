"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";

interface GoogleButtonProps {
  lang?: Lang;
  variant?: "continue" | "signup";
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}

function GoogleLogoSvg() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function GoogleButton({
  lang = "en",
  variant = "continue",
  loading = false,
  disabled = false,
  onClick,
  className = "",
}: GoogleButtonProps) {
  useLocaleLoaded(lang);
  const copy = getRedesignCopy(lang);
  const idleLabel =
    variant === "signup"
      ? copy.auth.signUpWithGoogle
      : copy.auth.continueWithGoogle;
  const label = loading ? copy.auth.signingInWithGoogle : idleLabel;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-label={idleLabel}
      aria-busy={loading}
      data-testid="google-signin-button"
      className={`inline-flex min-h-[44px] w-full items-center justify-center gap-3 rounded-control border-2 border-brand-blue/25 bg-brand-surface px-4 py-2.5 text-sm font-extrabold text-brand-ink shadow-sm transition hover:border-brand-blue/50 hover:bg-brand-cream focus:outline-none focus:ring-2 focus:ring-brand-blue focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-sky-300/25 dark:hover:border-sky-300/50 sm:text-base ${className}`}
    >
      {loading ? (
        <Loader2
          className="h-5 w-5 shrink-0 animate-spin text-brand-heading"
          aria-hidden="true"
        />
      ) : (
        <GoogleLogoSvg />
      )}
      <span>{label}</span>
    </button>
  );
}

export function GoogleAuthDivider({ lang = "en" }: { lang?: Lang }) {
  useLocaleLoaded(lang);
  const copy = getRedesignCopy(lang);
  return (
    <div className="my-4 flex items-center gap-3" role="separator">
      <div className="h-px flex-1 bg-brand-blue/15" />
      <span className="text-xs font-extrabold uppercase tracking-wider text-brand-ink-muted">
        — {copy.auth.orDivider} —
      </span>
      <div className="h-px flex-1 bg-brand-blue/15" />
    </div>
  );
}
