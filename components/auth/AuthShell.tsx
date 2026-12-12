"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Globe, ShieldCheck } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { savePreferredLang } from "@/lib/api/borrowerSession";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export interface AuthShellProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  children: React.ReactNode;
}

const LANG_OPTIONS: ReadonlyArray<{ code: Lang; label: string }> = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
  { code: "or", label: "ଓଡ଼ିଆ" },
];

export function AuthShell({ lang, onLangChange, children }: AuthShellProps) {
  useLocaleLoaded(lang);
  const copy = getRedesignCopy(lang);

  const handleSelectLang = (next: Lang) => {
    savePreferredLang(next);
    onLangChange(next);
  };

  return (
    <div className="min-h-screen bg-brand-cream lg:flex">
      {/* Left Column (45%): Deep Blue Gradient Brand & Illustration */}
      <aside className="relative flex flex-col justify-between bg-gradient-to-br from-brand-blue-dark via-brand-blue to-brand-blue-light px-6 py-8 text-white sm:px-10 lg:w-[45%] lg:px-12 lg:py-10">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex min-h-touch items-center gap-3 focus-visible:rounded-control"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-white text-base font-black text-[#0B2A5B] shadow-sm">
                <span className="text-[#D97706]">C</span>S
              </div>
              <div className="leading-tight">
                <span className="block text-lg font-extrabold">{copy.nav.brand}</span>
                <span className="block text-xs text-white/75">{copy.nav.tagline}</span>
              </div>
            </Link>

            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </div>

          <h1 className="mt-8 text-2xl font-black tracking-tight sm:text-3xl">
            {copy.auth.leftHeading}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
            {copy.auth.leftSubtitle}
          </p>

          {/* Clean SVG Illustration: Borrower + AI Voice Financial Assistant */}
          <div className="mt-7 rounded-[20px] border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
            <svg
              viewBox="0 0 360 190"
              className="mx-auto h-auto w-full max-w-sm"
              role="img"
              aria-label="Illustration of a borrower interacting with an AI voice financial assistant"
            >
              {/* Soft background glow */}
              <circle cx="95" cy="95" r="68" fill="rgba(255,255,255,0.08)" />
              <circle cx="265" cy="85" r="56" fill="rgba(245,158,11,0.14)" />

              {/* Borrower Avatar */}
              <circle cx="95" cy="70" r="24" fill="#FDE68A" />
              <path
                d="M73 66 C75 46, 115 46, 117 66 C110 56, 80 56, 73 66 Z"
                fill="#1E293B"
              />
              <path
                d="M55 150 C55 118, 135 118, 135 150 Z"
                fill="#F59E0B"
              />
              {/* Speech bubble from borrower */}
              <rect
                x="130"
                y="34"
                width="96"
                height="34"
                rx="10"
                fill="#FFFFFF"
              />
              <text
                x="178"
                y="55"
                textAnchor="middle"
                className="fill-[#0B2A5B] text-[11px] font-bold"
              >
                &quot;No CIBIL score?&quot;
              </text>

              {/* Voice Soundwave Bridge */}
              <rect x="148" y="92" width="5" height="18" rx="2.5" fill="#F59E0B" />
              <rect x="159" y="84" width="5" height="34" rx="2.5" fill="#FCD34D" />
              <rect x="170" y="78" width="5" height="46" rx="2.5" fill="#FFFFFF" />
              <rect x="181" y="86" width="5" height="30" rx="2.5" fill="#FCD34D" />
              <rect x="192" y="92" width="5" height="18" rx="2.5" fill="#F59E0B" />

              {/* AI Financial Assistant Smartphone */}
              <rect
                x="220"
                y="24"
                width="102"
                height="144"
                rx="16"
                fill="#FFFFFF"
                stroke="#F59E0B"
                strokeWidth="3"
              />
              <rect x="232" y="38" width="78" height="24" rx="6" fill="#0B2A5B" />
              <text
                x="271"
                y="54"
                textAnchor="middle"
                className="fill-[#FCD34D] text-[10px] font-bold"
              >
                AI Explainer
              </text>

              {/* Score Ring inside Phone — shared semicircle geometry */}
              <rect x="231" y="72" width="80" height="44" rx="8" fill="#FFF9F0" />
              <svg x="231" y="72" width="80" height="44" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet">
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="16"
                  strokeLinecap="round"
                  pathLength={100}
                />
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="#15803D"
                  strokeWidth="16"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray="78 100"
                />
                <text
                  x="100"
                  y="88"
                  textAnchor="middle"
                  className="fill-[#0B2A5B] text-[20px] font-black"
                >
                  78
                </text>
                <text
                  x="100"
                  y="108"
                  textAnchor="middle"
                  className="fill-[#475569] text-[10px] font-bold"
                >
                  /100
                </text>
              </svg>

              {/* Bottom Pill */}
              <rect x="234" y="132" width="74" height="20" rx="10" fill="#DCFCE7" />
              <text
                x="271"
                y="146"
                textAnchor="middle"
                className="fill-[#15803D] text-[9px] font-bold"
              >
                ₹ Cash-Flow Ready
              </text>
            </svg>
          </div>
        </div>

        {/* Trust Items */}
        <div className="mt-8 space-y-2.5 border-t border-white/15 pt-6">
          {copy.auth.trustItems.map((item) => (
            <div key={item} className="flex items-center gap-2.5 text-sm text-white/90">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-brand-saffron"
                aria-hidden="true"
              />
              <span>{item}</span>
            </div>
          ))}
          <div className="flex items-center gap-2 pt-2 text-xs text-white/70">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-saffron" aria-hidden="true" />
            <span>{copy.footer.disclaimer}</span>
          </div>
        </div>
      </aside>

      {/* Right Column (55%): Warm Off-White Container with White Rounded Card */}
      <main className="flex flex-1 flex-col justify-center bg-brand-cream px-4 py-8 sm:px-8 lg:w-[55%] lg:px-12 lg:py-10">
        <div className="mx-auto w-full max-w-xl">
          {/* Top Language & Theme Bar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-ink-muted">
              <Globe className="h-4 w-4 text-brand-heading" aria-hidden="true" />
              <span>{copy.auth.preferredLangLabel}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center rounded-control border border-brand-blue/15 bg-brand-surface p-1 shadow-sm dark:border-sky-300/20"
                role="group"
                aria-label="Language selector"
              >
                {LANG_OPTIONS.map((opt) => {
                  const active = lang === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => handleSelectLang(opt.code)}
                      aria-pressed={active}
                      className={`min-h-[38px] rounded-[9px] px-3 py-1 text-xs font-bold transition-colors sm:text-sm ${
                        active
                          ? "bg-brand-blue text-white shadow-sm"
                          : "text-brand-ink-muted hover:bg-brand-cream hover:text-brand-heading"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <ThemeToggle lang={lang} />
            </div>
          </div>

          {/* Rounded Card */}
          <div className="rounded-card border border-brand-blue/10 bg-brand-surface p-6 shadow-lg dark:border-sky-300/20 sm:p-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
