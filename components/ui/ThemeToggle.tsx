"use client";

import React, { useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import {
  applyResolvedThemeToDocument,
  getNextThemePreference,
  persistThemePreference,
  resolveTheme,
  triggerInstantThemeSwitch,
  useOptionalTheme,
  type ThemePreference,
} from "./ThemeProvider";

interface ThemeCopy {
  label: string;
  light: string;
  dark: string;
  system: string;
  toggleTooltip: string;
}

const THEME_COPY: Record<Lang, ThemeCopy> = {
  en: {
    label: "Theme",
    light: "Light",
    dark: "Dark",
    system: "System",
    toggleTooltip: "Switch theme (Light / Dark / System)",
  },
  hi: {
    label: "थीम",
    light: "लाइट",
    dark: "डार्क",
    system: "सिस्टम",
    toggleTooltip: "थीम बदलें (लाइट / डार्क / सिस्टम)",
  },
  or: {
    label: "ଥିମ୍",
    light: "ଲାଇଟ୍",
    dark: "ଡାର୍କ",
    system: "ସିଷ୍ଟମ୍",
    toggleTooltip: "ଥିମ୍ ବଦଳାନ୍ତୁ (ଲାଇଟ୍ / ଡାର୍କ / ସିଷ୍ଟମ୍)",
  },
};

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
  const copy = THEME_COPY[lang] ?? THEME_COPY.en;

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
    triggerInstantThemeSwitch();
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
        <span className="min-w-[4.25rem] whitespace-nowrap text-center">
          {currentLabel}
        </span>
      )}
    </button>
  );
}
