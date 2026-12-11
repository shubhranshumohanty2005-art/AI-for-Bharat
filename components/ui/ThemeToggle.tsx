"use client";

import React, { useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import {
  applyResolvedThemeToDocument,
  getNextThemePreference,
  persistThemePreference,
  resolveTheme,
  useOptionalTheme,
  type ThemePreference,
} from "./ThemeProvider";

export interface ThemeToggleProps {
  lang?: Lang;
  compact?: boolean;
  tone?: "auto" | "on-dark";
  className?: string;
}

export function ThemeToggle({
  lang = "en",
  compact = false,
  tone = "auto",
  className = "",
}: ThemeToggleProps) {
  const ctx = useOptionalTheme();
  const [fallbackPref, setFallbackPref] = useState<ThemePreference>("system");

  const preference = ctx ? ctx.preference : fallbackPref;
  const copy = getRedesignCopy(lang).theme;

  const currentLabel =
    preference === "light"
      ? copy.light
      : preference === "dark"
      ? copy.dark
      : copy.system;

  const handleToggle = () => {
    if (ctx) {
      ctx.cycleTheme();
      return;
    }
    const next = getNextThemePreference(fallbackPref);
    setFallbackPref(next);
    persistThemePreference(next);
    applyResolvedThemeToDocument(resolveTheme(next));
  };

  const Icon =
    preference === "light" ? Sun : preference === "dark" ? Moon : Monitor;

  const toneClasses =
    tone === "on-dark"
      ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
      : "border-brand-blue/25 bg-brand-surface text-brand-heading hover:bg-brand-muted dark:border-sky-300/25";

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={copy.toggleTooltip}
      aria-label={`${copy.label}: ${currentLabel}. ${copy.toggleTooltip}`}
      data-testid="theme-toggle"
      data-theme-pref={preference}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-control border px-2.5 py-2 text-xs font-bold transition-colors ${toneClasses} ${className}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {compact ? (
        <span className="sr-only">
          {copy.label}: {currentLabel}
        </span>
      ) : (
        <span className="whitespace-nowrap">{currentLabel}</span>
      )}
    </button>
  );
}
