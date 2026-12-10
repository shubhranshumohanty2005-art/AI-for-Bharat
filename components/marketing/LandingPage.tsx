"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  BarChart3,
  Bot,
  Briefcase,
  CheckCircle2,
  CreditCard,
  EyeOff,
  FileWarning,
  Globe,
  GraduationCap,
  HeartHandshake,
  Home,
  IndianRupee,
  Landmark,
  Languages,
  Lock,
  Menu,
  Mic,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sprout,
  Store,
  Tractor,
  TrendingUp,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from "lucide-react";
import { LANGS, type Lang } from "@/lib/contracts";
import {
  loadSavedLang,
  savePreferredLang,
  type BorrowerCategory,
} from "@/lib/api/borrowerSession";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { speak, stopSpeaking } from "@/lib/voice/speech";

const LANG_OPTIONS: ReadonlyArray<{ code: Lang; label: string }> = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
  { code: "or", label: "ଓଡ଼ିଆ" },
];

const VOICE_WELCOME_SUMMARIES: Record<Lang, string> = {
  en: "Welcome to CreditSetu Lite. Your financial future starts here. Even without a CIBIL score, you can give consent on your own terms, get an illustrative cash-flow readiness score, and receive plain-language AI guidance reviewed by a human officer.",
  hi: "क्रेडिटसेतु लाइट में आपका स्वागत है। आपका आर्थिक भविष्य यहीं से शुरू होता है। बिना CIBIL स्कोर के भी आप अपनी सहमति से अपना कैश-फ़्लो तैयारी स्कोर समझ सकते हैं और मानव अधिकारी द्वारा जाँचे गए ऋण विकल्प देख सकते हैं।",
  or: "କ୍ରେଡିଟ୍‌ସେତୁ ଲାଇଟ୍‌କୁ ସ୍ୱାଗତ। ଆପଣଙ୍କ ଆର୍ଥିକ ଭବିଷ୍ୟତ ଏଠାରୁ ଆରମ୍ଭ ହୁଏ। CIBIL ସ୍କୋର ନଥିଲେ ମଧ୍ୟ ଆପଣ ନିଜ ସମ୍ମତିରେ କ୍ୟାସ୍-ଫ୍ଲୋ ପ୍ରସ୍ତୁତି ସ୍କୋର ଦେଖିପାରିବେ ଏବଂ ମାନବ ଅଧିକାରୀଙ୍କ ଯାଞ୍ଚ ସହିତ ଉତ୍ତମ ଋଣ ସୁଯୋଗ ପାଇପାରିବେ।",
};

const WHO_CAN_USE_CATEGORIES: readonly BorrowerCategory[] = [
  "farmer",
  "vendor",
  "gig_worker",
  "student",
  "shg_member",
  "other",
  "other",
  "other",
];

const PROBLEM_ICONS = [FileWarning, TrendingUp, ShieldAlert, IndianRupee] as const;
const STEP_ICONS = [Languages, ShieldCheck, Bot, BarChart3, UserCheck] as const;
const FEATURE_ICONS = [
  Sparkles,
  Mic,
  Globe,
  BarChart3,
  CreditCard,
  Lock,
  UserCheck,
  WifiOff,
] as const;
const WHO_ICONS = [
  Tractor,
  Store,
  Briefcase,
  GraduationCap,
  Users,
  Home,
  ShoppingBag,
  Sprout,
] as const;
const PRIVACY_ICONS = [
  BadgeCheck,
  Landmark,
  ShieldCheck,
  Lock,
  EyeOff,
  HeartHandshake,
] as const;

export function LandingPage() {
  const [lang, setLang] = useState<Lang>("en");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(0);
  const [activeFeatureIdx, setActiveFeatureIdx] = useState<number | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [demoPrompt, setDemoPrompt] = useState("Why don't I have a CIBIL score?");
  const [demoReply, setDemoReply] = useState<string>(
    "If you have never taken a formal bank loan or credit card, credit bureaus have no repayment file for you ('New to Credit / Thin File'). You can build readiness safely using consented UPI, ledger, and utility bill patterns."
  );

  useEffect(() => {
    const saved = loadSavedLang();
    setLang(saved);
    return () => {
      stopSpeaking();
    };
  }, []);

  const copy = getRedesignCopy(lang);

  const handleLangChange = (nextLang: Lang) => {
    setLang(nextLang);
    savePreferredLang(nextLang);
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    }
    setVoiceNote(null);
  };

  const handleVoiceWelcome = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    setVoiceNote(null);
    const started = speak(VOICE_WELCOME_SUMMARIES[lang], {
      lang,
      rate: 1.0,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => {
        setIsSpeaking(false);
        setVoiceNote(
          lang === "hi"
            ? "इस ब्राउज़र में वॉइस प्लेबैक उपलब्ध नहीं है — कृपया नीचे पढ़ें या डेमो लॉगिन करें।"
            : lang === "or"
              ? "ଏହି ବ୍ରାଉଜରରେ ଭଏସ୍ ଉପଲବ୍ଧ ନାହିଁ — ଦୟାକରି ତଳେ ପଢ଼ନ୍ତୁ କିମ୍ବା ଡେମୋ ଲଗଇନ୍ କରନ୍ତୁ।"
              : "Voice playback is unavailable in this browser — you can read all sections below or try the demo."
        );
      },
    });
    if (!started) {
      setIsSpeaking(false);
    }
  };

  const renderLanguageSelector = (idPrefix: string) => (
    <div
      className="inline-flex items-center rounded-control border border-brand-blue/15 bg-brand-cream p-1"
      role="group"
      aria-label="Language selector"
    >
      {LANG_OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={`${idPrefix}-${opt.code}`}
            type="button"
            onClick={() => handleLangChange(opt.code)}
            aria-pressed={active}
            className={`min-h-[38px] rounded-[9px] px-2.5 py-1 text-xs font-bold transition-colors sm:text-sm ${
              active
                ? "bg-brand-blue text-brand-surface shadow-sm"
                : "text-brand-ink-muted hover:bg-brand-surface hover:text-brand-blue"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-brand-cream text-brand-ink">
      {/* A. Sticky Navigation Bar */}
      <header className="sticky top-0 z-50 border-b border-brand-blue/10 bg-brand-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            href="#home"
            className="flex min-h-touch items-center gap-3 focus-visible:rounded-control"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-blue text-base font-black tracking-tight text-brand-surface shadow-sm">
              <span className="text-brand-saffron">C</span>S
            </div>
            <div className="leading-tight">
              <span className="block text-lg font-extrabold text-brand-blue">
                {copy.nav.brand}
              </span>
              <span className="block text-xs font-medium text-brand-ink-muted">
                {copy.nav.tagline}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-5 lg:flex"
          >
            <a
              href="#home"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue"
            >
              {copy.nav.home}
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue"
            >
              {copy.nav.howItWorks}
            </a>
            <a
              href="#features"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue"
            >
              {copy.nav.features}
            </a>
            <a
              href="#about"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue"
            >
              {copy.nav.about}
            </a>
            <a
              href="#contact"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue"
            >
              {copy.footer.contact}
            </a>
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            {renderLanguageSelector("nav-desktop")}
            <Link
              href="/login"
              className="inline-flex min-h-touch items-center justify-center rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-muted"
            >
              {copy.nav.login}
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-touch items-center justify-center gap-1.5 rounded-control bg-brand-saffron px-5 py-2 text-sm font-extrabold text-brand-blue-dark shadow-sm transition-colors hover:bg-brand-saffron-dark hover:text-brand-surface"
            >
              {copy.nav.getStarted}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-control border border-brand-blue/20 bg-brand-surface text-brand-blue"
            >
              {mobileMenuOpen ? (
                <X className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Menu className="h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="border-t border-brand-blue/10 bg-brand-surface px-4 py-4 lg:hidden"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              {renderLanguageSelector("nav-mobile")}
            </div>
            <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
              <a
                href="#home"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream"
              >
                {copy.nav.home}
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream"
              >
                {copy.nav.howItWorks}
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream"
              >
                {copy.nav.features}
              </a>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream"
              >
                {copy.nav.about}
              </a>
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-touch items-center justify-center rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2.5 text-sm font-bold text-brand-blue"
              >
                {copy.nav.login}
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-touch items-center justify-center rounded-control bg-brand-saffron px-4 py-2.5 text-sm font-extrabold text-brand-blue-dark"
              >
                {copy.nav.getStarted}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* B. Hero Section */}
        <section
          id="home"
          className="relative overflow-hidden border-b border-brand-blue/10 bg-gradient-to-b from-brand-surface via-brand-cream to-brand-cream py-12 sm:py-16 lg:py-20"
        >
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            {/* Hero Left */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-saffron-dark/30 bg-brand-saffron-light px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-blue-dark">
                <Sparkles className="h-3.5 w-3.5 text-brand-saffron-dark" aria-hidden="true" />
                <span>{copy.hero.badge}</span>
              </div>

              <h1 className="mt-5 text-3xl font-black tracking-tight text-brand-blue sm:text-4xl lg:text-[2.85rem] lg:leading-[1.12]">
                {copy.hero.title}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-brand-ink-muted sm:text-lg">
                {copy.hero.subtitle}
              </p>

              {/* Action Buttons */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3 text-base font-extrabold text-brand-surface shadow-md transition-colors hover:bg-brand-blue-light"
                >
                  <span>{copy.hero.getStarted}</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>

                <a
                  href="#how-it-works"
                  className="inline-flex min-h-touch items-center justify-center rounded-control border border-brand-blue/25 bg-brand-surface px-5 py-3 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-muted"
                >
                  {copy.hero.exploreHow}
                </a>

                <button
                  type="button"
                  onClick={() => setAssistantOpen(true)}
                  className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-saffron px-4 py-3 text-sm font-extrabold text-brand-blue-dark shadow-sm transition-colors hover:bg-brand-saffron-dark hover:text-white"
                >
                  <Bot className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Try AI Assistant</span>
                </button>

                <button
                  type="button"
                  onClick={handleVoiceWelcome}
                  aria-pressed={isSpeaking}
                  className={`inline-flex min-h-touch items-center justify-center gap-2 rounded-control border px-4 py-3 text-sm font-bold transition-colors ${
                    isSpeaking
                      ? "border-brand-saffron-dark bg-brand-saffron text-brand-blue-dark"
                      : "border-brand-saffron-dark/40 bg-brand-saffron-light text-brand-blue-dark hover:bg-brand-saffron"
                  }`}
                >
                  {isSpeaking ? (
                    <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{copy.hero.voiceBtn}</span>
                </button>
              </div>

              {voiceNote && (
                <p
                  role="status"
                  className="mt-3 rounded-control border border-brand-blue/15 bg-brand-surface px-3.5 py-2 text-xs font-medium text-brand-ink-muted"
                >
                  {voiceNote}
                </p>
              )}

              <div className="mt-4">
                <Link
                  href="/login?tab=demo"
                  className="inline-flex min-h-touch items-center gap-2 text-sm font-extrabold text-brand-blue underline decoration-brand-saffron decoration-2 underline-offset-4 hover:text-brand-blue-light"
                >
                  <span>{copy.hero.noCibilCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {/* 3 Trust Badges */}
              <div className="mt-7 flex flex-wrap gap-3">
                {copy.hero.trustBadges.map((badgeText, idx) => {
                  const Icon = idx === 0 ? Lock : idx === 1 ? Award : UserCheck;
                  return (
                    <div
                      key={badgeText}
                      className="inline-flex items-center gap-2 rounded-control border border-brand-blue/15 bg-brand-surface px-3.5 py-2 text-xs font-bold text-brand-blue shadow-sm sm:text-sm"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-status-success" aria-hidden="true" />
                      <span>{badgeText}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Hero Right: Crisp Fintech Illustration Card */}
            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-lg rounded-[24px] border border-brand-blue/15 bg-gradient-to-br from-brand-blue-dark via-brand-blue to-brand-blue-light p-6 text-brand-surface shadow-xl sm:p-8">
                {/* Decorative floating Rupee & Shield badges */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-brand-saffron-light backdrop-blur">
                    <ShieldCheck className="h-4 w-4 text-brand-saffron" aria-hidden="true" />
                    <span>{copy.hero.previewLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200">
                    <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>UPI · Ledger · Bills</span>
                  </span>
                </div>

                {/* Inner Mobile Phone Frame */}
                <div className="relative rounded-[20px] border border-white/20 bg-brand-surface p-5 text-brand-ink shadow-lg">
                  <div className="flex items-center justify-between border-b border-brand-blue/10 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-blue text-xs font-black text-brand-saffron">
                        CS
                      </span>
                      <span className="text-xs font-extrabold text-brand-blue">
                        {copy.hero.previewScoreTitle}
                      </span>
                    </div>
                    <span className="rounded-full bg-brand-saffron-light px-2.5 py-0.5 text-[11px] font-extrabold text-brand-blue-dark">
                      READY
                    </span>
                  </div>

                  {/* Score Gauge + Bar Trend */}
                  <div className="mt-4 grid items-center gap-4 sm:grid-cols-2">
                    <div className="flex flex-col items-center justify-center rounded-card bg-brand-cream p-4 text-center">
                      <svg
                        viewBox="0 0 120 80"
                        className="h-24 w-32"
                        role="img"
                        aria-label="Illustrative score 78 out of 100"
                      >
                        <path
                          d="M 16 68 A 44 44 0 0 1 104 68"
                          fill="none"
                          stroke="#E2E8F0"
                          strokeWidth="10"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 16 68 A 44 44 0 0 1 94 34"
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth="10"
                          strokeLinecap="round"
                        />
                        <text
                          x="60"
                          y="56"
                          textAnchor="middle"
                          className="fill-[#0B2A5B] text-[22px] font-black"
                        >
                          78
                        </text>
                        <text
                          x="60"
                          y="72"
                          textAnchor="middle"
                          className="fill-[#475569] text-[10px] font-bold"
                        >
                          / 100
                        </text>
                      </svg>
                      <span className="mt-1 text-[11px] font-bold text-brand-ink-muted">
                        Not a real CIBIL score
                      </span>
                    </div>

                    {/* Financial Growth Bars */}
                    <div className="rounded-card border border-brand-blue/10 bg-brand-surface p-3.5">
                      <div className="flex items-center justify-between text-xs font-bold text-brand-blue">
                        <span>{copy.hero.previewGrowth}</span>
                        <span className="inline-flex items-center text-status-success">
                          <IndianRupee className="h-3 w-3" aria-hidden="true" />
                          +18%
                        </span>
                      </div>
                      <div className="mt-3 flex h-16 items-end justify-between gap-2">
                        {[36, 48, 44, 62, 74, 88].map((pct, i) => (
                          <div
                            key={i}
                            className="flex flex-1 flex-col items-center justify-end gap-1 h-full"
                          >
                            <div
                              style={{ height: `${pct}%` }}
                              className={`w-full rounded-t-md ${
                                i >= 4
                                  ? "bg-brand-saffron motion-safe:animate-pulse"
                                  : "bg-brand-blue/80"
                              }`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* AI Assistant Wave Badge */}
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-control bg-brand-blue px-3.5 py-2.5 text-brand-surface">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-saffron text-brand-blue-dark">
                        <Mic className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">{copy.hero.previewAi}</p>
                        <p className="truncate text-[11px] text-white/75">
                          {copy.hero.previewScoreNote}
                        </p>
                      </div>
                    </div>
                    {/* Soundwave bars */}
                    <div className="flex items-center gap-1" aria-hidden="true">
                      <span className="h-3 w-1 rounded-full bg-brand-saffron motion-safe:animate-pulse" />
                      <span className="h-5 w-1 rounded-full bg-brand-saffron motion-safe:animate-pulse" />
                      <span className="h-4 w-1 rounded-full bg-brand-saffron motion-safe:animate-pulse" />
                      <span className="h-6 w-1 rounded-full bg-brand-saffron motion-safe:animate-pulse" />
                    </div>
                  </div>
                </div>

                {/* Bottom trust strip on card */}
                <div className="mt-4 flex items-center justify-between text-xs font-semibold text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-brand-saffron" aria-hidden="true" />
                    Consent-First AA Flow
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <IndianRupee className="h-3.5 w-3.5 text-brand-saffron" aria-hidden="true" />
                    Zero Hidden Pulls
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* C. Problem Section (#about) */}
        <section id="about" className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue sm:text-3xl">
                {copy.problem.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted sm:text-lg">
                {copy.problem.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {copy.problem.cards.map((card, idx) => {
                const Icon = PROBLEM_ICONS[idx % PROBLEM_ICONS.length] ?? FileWarning;
                return (
                  <article
                    key={card.title}
                    className="rounded-card border border-brand-blue/10 bg-brand-surface p-6 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-control bg-brand-saffron-light text-brand-blue-dark">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-lg font-extrabold text-brand-blue">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted">
                      {card.desc}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* D. How It Works (#how-it-works) */}
        <section
          id="how-it-works"
          className="border-y border-brand-blue/10 bg-brand-surface py-14 sm:py-16 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue sm:text-3xl">
                {copy.howItWorks.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted sm:text-lg">
                {copy.howItWorks.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {copy.howItWorks.steps.map((step, idx) => {
                const Icon = STEP_ICONS[idx % STEP_ICONS.length] ?? Languages;
                const expanded = activeStepIdx === idx;
                return (
                  <button
                    key={step.title}
                    type="button"
                    onClick={() => setActiveStepIdx(expanded ? null : idx)}
                    aria-expanded={expanded}
                    className={`relative flex flex-col rounded-card border p-5 text-left shadow-sm transition ${
                      expanded
                        ? "border-brand-saffron-dark bg-brand-saffron-light/40 ring-2 ring-brand-saffron"
                        : "border-brand-blue/10 bg-brand-cream hover:border-brand-blue/30"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex h-11 w-11 items-center justify-center rounded-control bg-brand-blue text-brand-saffron">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-black uppercase tracking-wider text-brand-blue/40">
                        0{idx + 1}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-brand-blue">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted">
                      {step.desc}
                    </p>
                    {expanded && (
                      <p className="mt-3 rounded-lg bg-white p-2.5 text-xs font-semibold text-brand-blue">
                        {idx === 0 && "Select Odia, Hindi, or English at registration or any page."}
                        {idx === 1 && "Toggle UPI Summary, Ledger, Bill Payments, or Assisted Help individually."}
                        {idx === 2 && "Groq Llama -> NVIDIA NIM -> Deterministic template fallback at temperature 0.2."}
                        {idx === 3 && "5 weighted factors (0–100); requires >= 3 months & >= 2 consented sources."}
                        {idx === 4 && "Human credit officer must approve or reject every referral with >= 15 char reason."}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* E. Key Features (#features) */}
        <section id="features" className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue sm:text-3xl">
                {copy.features.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted sm:text-lg">
                {copy.features.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {copy.features.cards.map((feature, idx) => {
                const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length] ?? Sparkles;
                const open = activeFeatureIdx === idx;
                return (
                  <article
                    key={feature.title}
                    className="flex flex-col justify-between rounded-card border border-brand-blue/10 bg-brand-surface p-5 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-control bg-brand-blue/10 text-brand-blue">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-base font-extrabold text-brand-blue">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted">
                        {feature.desc}
                      </p>
                      {open && (
                        <p className="mt-3 rounded-control bg-brand-cream p-2.5 text-xs font-semibold text-brand-blue">
                          Available inside the Borrower Dashboard once you sign in with OTP or Demo Mode. Zero raw PII leaves the server.
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveFeatureIdx(open ? null : idx)}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-brand-blue underline"
                    >
                      {open ? "Show Less" : "Learn More"}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* F. Who Can Use CreditSetu? */}
        <section className="border-y border-brand-blue/10 bg-brand-surface py-14 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue sm:text-3xl">
                {copy.whoCanUse.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted sm:text-lg">
                {copy.whoCanUse.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {copy.whoCanUse.items.map((label, idx) => {
                const Icon = WHO_ICONS[idx % WHO_ICONS.length] ?? Tractor;
                const category = WHO_CAN_USE_CATEGORIES[idx] ?? "other";
                return (
                  <Link
                    key={label}
                    href={`/register?category=${category}`}
                    className="group flex min-h-touch items-center justify-between gap-3 rounded-card border border-brand-blue/15 bg-brand-cream p-5 transition-all hover:border-brand-saffron-dark hover:bg-brand-saffron-light/40 hover:shadow-sm"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-surface text-brand-blue shadow-sm group-hover:bg-brand-blue group-hover:text-brand-saffron">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-base font-extrabold text-brand-blue">
                        {label}
                      </span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-brand-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand-blue"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* G. Privacy & Security Section */}
        <section id="privacy" className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-status-success-bg px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide text-status-success">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Privacy &amp; Consent First</span>
              </div>
              <h2 className="mt-3 text-2xl font-black text-brand-blue sm:text-3xl">
                {copy.privacy.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted sm:text-lg">
                {copy.privacy.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {copy.privacy.points.map((point, idx) => {
                const Icon = PRIVACY_ICONS[idx % PRIVACY_ICONS.length] ?? BadgeCheck;
                return (
                  <div
                    key={point}
                    className="flex items-start gap-3.5 rounded-card border border-brand-blue/10 bg-brand-surface p-5 shadow-sm"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-status-success-bg text-status-success">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0 text-status-success"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-semibold leading-relaxed text-brand-ink">
                        {point}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* H. Final CTA Banner */}
        <section className="px-4 pb-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl overflow-hidden rounded-[24px] bg-gradient-to-r from-brand-blue-dark via-brand-blue to-brand-blue-light px-6 py-12 text-center text-brand-surface shadow-xl sm:px-12">
            <h2 className="mx-auto max-w-3xl text-2xl font-black sm:text-3xl">
              {copy.finalCta.heading}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base text-white/85 sm:text-lg">
              {copy.finalCta.subtitle}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-saffron px-7 py-3.5 text-base font-extrabold text-brand-blue-dark shadow-md transition-colors hover:bg-brand-saffron-dark hover:text-brand-surface"
              >
                <span>{copy.finalCta.button}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                href="/login?tab=demo"
                className="inline-flex min-h-touch items-center justify-center rounded-control border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-bold text-brand-surface transition-colors hover:bg-white/20"
              >
                {copy.auth.demoTab}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="contact" className="border-t border-brand-blue/15 bg-brand-blue-dark text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-brand-surface text-sm font-black text-brand-blue">
                  <span className="text-brand-saffron-dark">C</span>S
                </div>
                <div>
                  <span className="block text-lg font-extrabold">{copy.nav.brand}</span>
                  <span className="block text-xs text-white/75">{copy.nav.tagline}</span>
                </div>
              </div>
              <p className="mt-4 max-w-md text-xs leading-relaxed text-white/75">
                {copy.footer.disclaimer}
              </p>
              <div className="mt-5">
                <div
                  className="inline-flex items-center rounded-control border border-white/20 bg-white/10 p-1"
                  role="group"
                  aria-label="Footer language selector"
                >
                  {LANGS.map((code) => {
                    const label =
                      code === "en" ? "English" : code === "hi" ? "हिंदी" : "ଓଡ଼ିଆ";
                    const active = lang === code;
                    return (
                      <button
                        key={`footer-${code}`}
                        type="button"
                        onClick={() => handleLangChange(code)}
                        aria-pressed={active}
                        className={`min-h-[36px] rounded-[8px] px-2.5 py-1 text-xs font-bold transition-colors ${
                          active
                            ? "bg-brand-saffron text-brand-blue-dark"
                            : "text-white/80 hover:text-white"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:col-span-7">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-saffron">
                  Platform
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-white/80">
                  <li>
                    <a href="#about" className="hover:text-white hover:underline">
                      {copy.footer.about}
                    </a>
                  </li>
                  <li>
                    <a href="#how-it-works" className="hover:text-white hover:underline">
                      {copy.footer.howItWorks}
                    </a>
                  </li>
                  <li>
                    <Link href="/login" className="hover:text-white hover:underline">
                      {copy.nav.login}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-saffron">
                  Trust &amp; Help
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-white/80">
                  <li>
                    <a href="#privacy" className="hover:text-white hover:underline">
                      {copy.footer.privacy}
                    </a>
                  </li>
                  <li>
                    <a href="#privacy" className="hover:text-white hover:underline">
                      {copy.footer.terms}
                    </a>
                  </li>
                  <li>
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1.5 hover:text-white hover:underline"
                    >
                      <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.footer.support}</span>
                    </Link>
                  </li>
                  <li>
                    <Link href="/register" className="hover:text-white hover:underline">
                      {copy.footer.contact}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-saffron">
                  Review Desk
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-white/80">
                  <li>
                    <Link
                      href="/officer/login"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
                    >
                      <UserCheck className="h-4 w-4 text-brand-saffron" aria-hidden="true" />
                      <span>{copy.footer.officerPortal}</span>
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Interactive Demo AI Assistant Modal */}
      {assistantOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Try CreditSetu AI Assistant"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-lg rounded-card bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-brand-saffron-dark" />
                <h2 className="text-lg font-black text-brand-blue">
                  Interactive AI Explainer Preview
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAssistantOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close assistant"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-xs font-semibold text-brand-ink-muted">
              Ask a quick question in plain language (preview mode — sign in for consent-driven cash-flow scoring).
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                {
                  q: "Why don't I have a CIBIL score?",
                  a: "No past bank loan or credit card means bureaus have no file yet ('Thin File'). Regular UPI, business ledger, and on-time bills demonstrate readiness.",
                },
                {
                  q: "What is a secured loan?",
                  a: "A loan backed by a deposit or asset (e.g. small FD-backed loan), which helps first-time borrowers establish formal repayment history.",
                },
                {
                  q: "Is Cash-Flow Readiness a real CIBIL score?",
                  a: "No. It is an illustrative 0–100 score built from consented synthetic data only, and every lender referral is reviewed by a human officer.",
                },
              ].map((item) => (
                <button
                  key={item.q}
                  type="button"
                  onClick={() => {
                    setDemoPrompt(item.q);
                    setDemoReply(item.a);
                  }}
                  className="rounded-control border border-brand-blue/20 bg-brand-cream px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-brand-muted"
                >
                  {item.q}
                </button>
              ))}
            </div>
            <div className="mt-4 rounded-control bg-brand-cream p-4">
              <p className="text-xs font-extrabold text-brand-blue">Q: {demoPrompt}</p>
              <p className="mt-2 text-sm text-brand-ink">{demoReply}</p>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => speak(demoReply, { lang, rate: 1.0 })}
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/25 px-4 py-2 text-xs font-bold text-brand-blue"
              >
                <Volume2 className="h-4 w-4" />
                Listen
              </button>
              <Link
                href="/register"
                className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-saffron px-5 py-2 text-xs font-extrabold text-brand-blue-dark"
              >
                Start Full Assessment
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
