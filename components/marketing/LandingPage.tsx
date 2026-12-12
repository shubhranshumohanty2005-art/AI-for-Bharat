"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  KeyRound,
  Landmark,
  Languages,
  Lock,
  LogOut,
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
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const LandingAssistantModal = dynamic(
  () =>
    import("./LandingAssistantModal").then((m) => m.LandingAssistantModal),
  { ssr: false }
);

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
  const router = useRouter();
  const auth = useOptionalAuth();
  const [lang, setLang] = useState<Lang>("en");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(0);
  const [activeFeatureIdx, setActiveFeatureIdx] = useState<number | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [, setLocaleTick] = useState(0);
  const speechModuleRef = useRef<typeof import("@/lib/voice/speech") | null>(
    null
  );

  useEffect(() => {
    const saved = loadSavedLang();
    setLang(saved);
    return () => {
      speechModuleRef.current?.stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (lang === "en") return;
    let active = true;
    void import("@/lib/i18n/redesign").then((mod) => {
      const maybeEnsure = mod as {
        ensureRedesignLocale?: (l: Lang) => Promise<void>;
        ensureAllLocales?: (l?: Lang) => Promise<void>;
      };
      const loader =
        maybeEnsure.ensureRedesignLocale ?? maybeEnsure.ensureAllLocales;
      if (loader) {
        return loader(lang).then(() => {
          if (active) setLocaleTick((t) => t + 1);
        });
      }
      return undefined;
    });
    return () => {
      active = false;
    };
  }, [lang]);

  const copy = getRedesignCopy(lang);
  const authLoading = auth?.loading === true;
  const isSignedIn = !authLoading && Boolean(auth?.user);
  const effectiveRole = auth?.role ?? auth?.profile?.role ?? "user";
  const dashboardTarget =
    effectiveRole === "admin"
      ? { href: "/admin/dashboard", label: copy.nav.adminDashboard }
      : effectiveRole === "officer"
        ? { href: "/officer/dashboard", label: copy.nav.officerDashboard }
        : { href: "/dashboard", label: copy.nav.goToDashboard };

  const handleSignOut = async () => {
    if (!auth) return;
    await auth.signOut();
    setMobileMenuOpen(false);
    router.refresh();
  };

  const handleLangChange = (nextLang: Lang) => {
    setLang(nextLang);
    savePreferredLang(nextLang);
    if (isSpeaking) {
      speechModuleRef.current?.stopSpeaking();
      setIsSpeaking(false);
    }
    setVoiceNote(null);
  };

  const handleVoiceWelcome = async () => {
    const speechMod =
      speechModuleRef.current ?? (await import("@/lib/voice/speech"));
    speechModuleRef.current = speechMod;

    if (isSpeaking) {
      speechMod.stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    setVoiceNote(null);
    const started = speechMod.speak(VOICE_WELCOME_SUMMARIES[lang], {
      lang,
      rate: 1.0,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => {
        setIsSpeaking(false);
        setVoiceNote(
          lang === "hi"
            ? "इस ब्राउज़र में वॉइस प्लेबैक उपलब्ध नहीं है — कृपया नीचे पढ़ें या साइन इन करें।"
            : lang === "or"
              ? "ଏହି ବ୍ରାଉଜରରେ ଭଏସ୍ ଉପଲବ୍ଧ ନାହିଁ — ଦୟାକରି ତଳେ ପଢ଼ନ୍ତୁ କିମ୍ବା ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।"
              : "Voice playback is unavailable in this browser — you can read all sections below or sign in."
        );
      },
    });
    if (!started) {
      setIsSpeaking(false);
    }
  };

  const renderLanguageSelector = (idPrefix: string) => (
    <div
      className="inline-flex items-center rounded-control border border-brand-blue/15 bg-brand-cream p-1 dark:border-slate-700 dark:bg-slate-800"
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
                ? "bg-brand-blue text-brand-surface shadow-sm dark:bg-brand-saffron dark:text-brand-blue-dark"
                : "text-brand-ink-muted hover:bg-brand-surface hover:text-brand-blue dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-brand-cream text-brand-ink dark:bg-slate-950 dark:text-slate-100">
      {/* A. Sticky Navigation Bar */}
      <header className="sticky top-0 z-50 border-b border-brand-blue/10 bg-brand-surface/95 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            href="#home"
            className="flex min-h-touch items-center gap-3 focus-visible:rounded-control"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-blue text-base font-black tracking-tight text-white shadow-sm">
              <span className="text-brand-saffron">C</span>S
            </div>
            <div className="leading-tight">
              <span className="block text-lg font-extrabold text-brand-blue dark:text-sky-200">
                {copy.nav.brand}
              </span>
              <span className="block text-xs font-medium text-brand-ink-muted dark:text-slate-400">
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
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue dark:text-slate-300 dark:hover:text-sky-200"
            >
              {copy.nav.home}
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue dark:text-slate-300 dark:hover:text-sky-200"
            >
              {copy.nav.howItWorks}
            </a>
            <a
              href="#features"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue dark:text-slate-300 dark:hover:text-sky-200"
            >
              {copy.nav.features}
            </a>
            <a
              href="#about"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue dark:text-slate-300 dark:hover:text-sky-200"
            >
              {copy.nav.about}
            </a>
            <a
              href="#portals"
              className="text-sm font-semibold text-brand-ink-muted transition-colors hover:text-brand-blue dark:text-slate-300 dark:hover:text-sky-200"
            >
              {copy.nav.officerLogin}
            </a>
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            {renderLanguageSelector("nav-desktop")}
            <ThemeToggle lang={lang} />
            <div className="flex min-h-[44px] min-w-[280px] items-center justify-end gap-3">
            {authLoading ? (
              <div
                aria-hidden="true"
                data-testid="header-auth-skeleton"
                className="flex items-center gap-2"
              >
                <span className="h-11 w-[132px] animate-pulse rounded-control bg-brand-blue/10 dark:bg-slate-700" />
                <span className="h-11 w-[136px] animate-pulse rounded-control bg-brand-saffron/30 dark:bg-slate-700" />
              </div>
            ) : isSignedIn ? (
              <>
                <Link
                  href={dashboardTarget.href}
                  className="inline-flex min-h-touch items-center justify-center gap-1.5 rounded-control bg-brand-blue px-4 py-2 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-brand-blue-light dark:bg-brand-saffron dark:text-brand-blue-dark dark:hover:bg-brand-saffron-dark dark:hover:text-white"
                >
                  <span>{dashboardTarget.label}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex min-h-touch items-center justify-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.nav.signOut}</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-touch items-center justify-center rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
                >
                  {copy.nav.borrowerSignIn}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-touch items-center justify-center gap-1.5 rounded-control bg-brand-saffron px-5 py-2 text-sm font-extrabold text-brand-blue-dark shadow-sm transition-colors hover:bg-brand-saffron-dark hover:text-white"
                >
                  <span>{copy.nav.createAccount}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </>
            )}
            </div>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-control border border-brand-blue/20 bg-brand-surface text-brand-blue dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200"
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
            className="border-t border-brand-blue/10 bg-brand-surface px-4 py-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              {renderLanguageSelector("nav-mobile")}
              <ThemeToggle lang={lang} />
            </div>
            <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
              <a
                href="#home"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {copy.nav.home}
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {copy.nav.howItWorks}
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {copy.nav.features}
              </a>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {copy.nav.about}
              </a>
              <a
                href="#portals"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-touch items-center rounded-control px-3 text-sm font-semibold text-brand-ink hover:bg-brand-cream dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {copy.portals.heading}
              </a>
            </nav>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {authLoading ? (
                <div
                  aria-hidden="true"
                  className="col-span-full flex items-center gap-3"
                >
                  <span className="h-12 flex-1 animate-pulse rounded-control bg-brand-blue/10 dark:bg-slate-700" />
                  <span className="h-12 flex-1 animate-pulse rounded-control bg-brand-saffron/30 dark:bg-slate-700" />
                </div>
              ) : isSignedIn ? (
                <>
                  <Link
                    href={dashboardTarget.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-touch items-center justify-center gap-1.5 rounded-control bg-brand-blue px-4 py-2.5 text-sm font-extrabold text-white dark:bg-brand-saffron dark:text-brand-blue-dark"
                  >
                    <span>{dashboardTarget.label}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex min-h-touch items-center justify-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2.5 text-sm font-bold text-brand-blue dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.nav.signOut}</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-touch items-center justify-center rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2.5 text-sm font-bold text-brand-blue dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200"
                  >
                    {copy.nav.borrowerSignIn}
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-touch items-center justify-center rounded-control bg-brand-saffron px-4 py-2.5 text-sm font-extrabold text-brand-blue-dark"
                  >
                    {copy.nav.createAccount}
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        {/* B. Hero Section */}
        <section
          id="home"
          className="relative overflow-hidden border-b border-brand-blue/10 bg-gradient-to-b from-brand-surface via-brand-cream to-brand-cream py-12 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950 sm:py-16 lg:py-20"
        >
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            {/* Hero Left */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-saffron-dark/30 bg-brand-saffron-light px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-blue-dark dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200">
                <Sparkles className="h-3.5 w-3.5 text-brand-saffron-dark dark:text-amber-300" aria-hidden="true" />
                <span>{copy.hero.badge}</span>
              </div>

              <h1 className="mt-5 text-3xl font-black tracking-tight text-brand-blue dark:text-sky-200 sm:text-4xl lg:text-[2.85rem] lg:leading-[1.12]">
                {copy.hero.title}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-brand-ink-muted dark:text-slate-300 sm:text-lg">
                {copy.hero.subtitle}
              </p>

              {/* Action Buttons */}
              <div className="mt-7 flex min-h-[108px] flex-wrap items-center gap-3">
                {authLoading ? (
                  <div
                    aria-hidden="true"
                    data-testid="hero-auth-skeleton"
                    className="flex flex-wrap items-center gap-3"
                  >
                    <span className="h-12 w-[180px] animate-pulse rounded-control bg-brand-blue/15 dark:bg-slate-700" />
                    <span className="h-12 w-[152px] animate-pulse rounded-control bg-brand-blue/10 dark:bg-slate-800" />
                  </div>
                ) : isSignedIn ? (
                  <>
                    <Link
                      href={dashboardTarget.href}
                      className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3 text-base font-extrabold text-white shadow-md transition-colors hover:bg-brand-blue-light dark:bg-brand-saffron dark:text-brand-blue-dark dark:hover:bg-brand-saffron-dark dark:hover:text-white"
                    >
                      <span>{dashboardTarget.label}</span>
                      <ArrowRight className="h-5 w-5" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control border border-brand-blue/25 bg-brand-surface px-5 py-3 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.nav.signOut}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3 text-base font-extrabold text-white shadow-md transition-colors hover:bg-brand-blue-light dark:bg-brand-saffron dark:text-brand-blue-dark dark:hover:bg-brand-saffron-dark dark:hover:text-white"
                    >
                      <span>{copy.nav.createAccount}</span>
                      <ArrowRight className="h-5 w-5" aria-hidden="true" />
                    </Link>

                    <Link
                      href="/login"
                      className="inline-flex min-h-touch items-center justify-center rounded-control border border-brand-blue/25 bg-brand-surface px-5 py-3 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
                    >
                      {copy.nav.borrowerSignIn}
                    </Link>
                  </>
                )}

                <a
                  href="#how-it-works"
                  className="inline-flex min-h-touch items-center justify-center rounded-control border border-brand-blue/25 bg-brand-surface px-5 py-3 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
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
                  onClick={() => void handleVoiceWelcome()}
                  aria-pressed={isSpeaking}
                  className={`inline-flex min-h-touch items-center justify-center gap-2 rounded-control border px-4 py-3 text-sm font-bold transition-colors ${
                    isSpeaking
                      ? "border-brand-saffron-dark bg-brand-saffron text-brand-blue-dark"
                      : "border-brand-saffron-dark/40 bg-brand-saffron-light text-brand-blue-dark hover:bg-brand-saffron dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30"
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
                  className="mt-3 rounded-control border border-brand-blue/15 bg-brand-surface px-3.5 py-2 text-xs font-medium text-brand-ink-muted dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {voiceNote}
                </p>
              )}

              {!isSignedIn && (
                <div className="mt-4 min-h-[48px] sm:min-h-[44px]">
                  {!authLoading ? (
                    <Link
                      href="/register"
                      className="inline-flex min-h-touch items-center gap-2 text-sm font-extrabold text-brand-blue underline decoration-brand-saffron decoration-2 underline-offset-4 hover:text-brand-blue-light dark:text-sky-200 dark:hover:text-sky-100"
                    >
                      <span>{copy.hero.noCibilCta}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="block h-[48px] sm:h-[44px]"
                    />
                  )}
                </div>
              )}

              {/* 3 Trust Badges */}
              <div className="mt-7 flex flex-wrap gap-3">
                {copy.hero.trustBadges.map((badgeText, idx) => {
                  const Icon = idx === 0 ? Lock : idx === 1 ? Award : UserCheck;
                  return (
                    <div
                      key={badgeText}
                      className="inline-flex items-center gap-2 rounded-control border border-brand-blue/15 bg-brand-surface px-3.5 py-2 text-xs font-bold text-brand-blue shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-sky-200 sm:text-sm"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-status-success dark:text-emerald-400" aria-hidden="true" />
                      <span>{badgeText}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Hero Right: Crisp Fintech Illustration Card */}
            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-lg rounded-[24px] border border-brand-blue/15 bg-gradient-to-br from-brand-blue-dark via-brand-blue to-brand-blue-light p-6 text-white shadow-xl dark:border-slate-700 sm:p-8">
                {/* Decorative floating Rupee & Shield badges */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-brand-saffron-light">
                    <ShieldCheck className="h-4 w-4 text-brand-saffron" aria-hidden="true" />
                    <span>{copy.hero.previewLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200">
                    <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>UPI · Ledger · Bills</span>
                  </span>
                </div>

                {/* Inner Mobile Phone Frame */}
                <div className="relative rounded-[20px] border border-white/20 bg-brand-surface p-5 text-brand-ink shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                  <div className="flex items-center justify-between border-b border-brand-blue/10 pb-3 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-blue text-xs font-black text-brand-saffron">
                        CS
                      </span>
                      <span className="text-xs font-extrabold text-brand-blue dark:text-sky-200">
                        {copy.hero.previewScoreTitle}
                      </span>
                    </div>
                    <span className="rounded-full bg-brand-saffron-light px-2.5 py-0.5 text-[11px] font-extrabold text-brand-blue-dark dark:bg-amber-500/20 dark:text-amber-200">
                      READY
                    </span>
                  </div>

                  {/* Score Gauge + Bar Trend */}
                  <div className="mt-4 grid items-center gap-4 sm:grid-cols-2">
                    <div className="flex flex-col items-center justify-center rounded-card bg-brand-cream p-4 text-center dark:bg-slate-800">
                      <svg
                        viewBox="0 0 120 80"
                        className="h-24 w-32"
                        role="img"
                        aria-label="Illustrative score 78 out of 100"
                      >
                        <path
                          d="M 16 68 A 44 44 0 0 1 104 68"
                          fill="none"
                          className="stroke-slate-200 dark:stroke-slate-700"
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
                          className="fill-[#0B2A5B] dark:fill-sky-200 text-[22px] font-black"
                        >
                          78
                        </text>
                        <text
                          x="60"
                          y="72"
                          textAnchor="middle"
                          className="fill-[#475569] dark:fill-slate-300 text-[10px] font-bold"
                        >
                          / 100
                        </text>
                      </svg>
                      <span className="mt-1 text-[11px] font-bold text-brand-ink-muted dark:text-slate-300">
                        Not a real CIBIL score
                      </span>
                    </div>

                    {/* Financial Growth Bars */}
                    <div className="rounded-card border border-brand-blue/10 bg-brand-surface p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
                      <div className="flex items-center justify-between text-xs font-bold text-brand-blue dark:text-sky-200">
                        <span>{copy.hero.previewGrowth}</span>
                        <span className="inline-flex items-center text-status-success dark:text-emerald-400">
                          <IndianRupee className="h-3 w-3" aria-hidden="true" />
                          +18%
                        </span>
                      </div>
                      <div className="mt-3 flex h-16 items-end justify-between gap-2">
                        {[36, 48, 44, 62, 74, 88].map((pct, i) => (
                          <div
                            key={i}
                            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                          >
                            <div
                              style={{ height: `${pct}%` }}
                              className={`w-full rounded-t-md ${
                                i >= 4
                                  ? `bg-brand-saffron${isSpeaking ? " motion-safe:animate-pulse" : ""}`
                                  : "bg-brand-blue/80 dark:bg-sky-400/80"
                              }`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* AI Assistant Wave Badge */}
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-control bg-brand-blue px-3.5 py-2.5 text-white">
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
                      <span className={`h-3 w-1 rounded-full bg-brand-saffron${isSpeaking ? " motion-safe:animate-pulse" : ""}`} />
                      <span className={`h-5 w-1 rounded-full bg-brand-saffron${isSpeaking ? " motion-safe:animate-pulse" : ""}`} />
                      <span className={`h-4 w-1 rounded-full bg-brand-saffron${isSpeaking ? " motion-safe:animate-pulse" : ""}`} />
                      <span className={`h-6 w-1 rounded-full bg-brand-saffron${isSpeaking ? " motion-safe:animate-pulse" : ""}`} />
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
        <section id="about" className="cv-auto py-14 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue dark:text-sky-200 sm:text-3xl">
                {copy.problem.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted dark:text-slate-300 sm:text-lg">
                {copy.problem.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {copy.problem.cards.map((card, idx) => {
                const Icon = PROBLEM_ICONS[idx % PROBLEM_ICONS.length] ?? FileWarning;
                return (
                  <article
                    key={card.title}
                    className="rounded-card border border-brand-blue/10 bg-brand-surface p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-control bg-brand-saffron-light text-brand-blue-dark dark:bg-amber-500/20 dark:text-amber-300">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-lg font-extrabold text-brand-blue dark:text-sky-200">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted dark:text-slate-300">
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
          className="cv-auto border-y border-brand-blue/10 bg-brand-surface py-14 dark:border-slate-800 dark:bg-slate-900/60 sm:py-16 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue dark:text-sky-200 sm:text-3xl">
                {copy.howItWorks.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted dark:text-slate-300 sm:text-lg">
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
                        ? "border-brand-saffron-dark bg-brand-saffron-light/40 ring-2 ring-brand-saffron dark:border-amber-400 dark:bg-amber-950/30"
                        : "border-brand-blue/10 bg-brand-cream hover:border-brand-blue/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-control bg-brand-blue text-brand-saffron">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-black uppercase tracking-wider text-brand-blue/40 dark:text-sky-200/40">
                        0{idx + 1}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-brand-blue dark:text-sky-200">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted dark:text-slate-300">
                      {step.desc}
                    </p>
                    {expanded && (
                      <p className="mt-3 rounded-lg bg-brand-surface p-2.5 text-xs font-semibold text-brand-blue dark:bg-slate-800 dark:text-sky-200">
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
        <section id="features" className="cv-auto py-14 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue dark:text-sky-200 sm:text-3xl">
                {copy.features.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted dark:text-slate-300 sm:text-lg">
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
                    className="flex flex-col justify-between rounded-card border border-brand-blue/10 bg-brand-surface p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-control bg-brand-blue/10 text-brand-blue dark:bg-sky-500/20 dark:text-sky-200">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-base font-extrabold text-brand-blue dark:text-sky-200">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted dark:text-slate-300">
                        {feature.desc}
                      </p>
                      {open && (
                        <p className="mt-3 rounded-control bg-brand-cream p-2.5 text-xs font-semibold text-brand-blue dark:bg-slate-800 dark:text-sky-200">
                          Available inside the Borrower Dashboard once you sign in with Firebase Auth. Zero raw PII leaves the server.
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveFeatureIdx(open ? null : idx)}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-brand-blue underline dark:text-sky-200"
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
        <section className="cv-auto border-y border-brand-blue/10 bg-brand-surface py-14 dark:border-slate-800 dark:bg-slate-900/60 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black text-brand-blue dark:text-sky-200 sm:text-3xl">
                {copy.whoCanUse.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted dark:text-slate-300 sm:text-lg">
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
                    className="group flex min-h-touch items-center justify-between gap-3 rounded-card border border-brand-blue/15 bg-brand-cream p-5 transition-colors hover:border-brand-saffron-dark hover:bg-brand-saffron-light/40 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-500/50 dark:hover:bg-slate-800"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-surface text-brand-blue shadow-sm group-hover:bg-brand-blue group-hover:text-brand-saffron dark:bg-slate-800 dark:text-sky-200">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-base font-extrabold text-brand-blue dark:text-sky-200">
                        {label}
                      </span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-brand-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand-blue dark:text-slate-400 dark:group-hover:text-sky-200"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* G. Privacy & Security Section */}
        <section id="privacy" className="cv-auto py-14 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-status-success-bg px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide text-status-success dark:bg-emerald-950/60 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Privacy &amp; Consent First</span>
              </div>
              <h2 className="mt-3 text-2xl font-black text-brand-blue dark:text-sky-200 sm:text-3xl">
                {copy.privacy.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted dark:text-slate-300 sm:text-lg">
                {copy.privacy.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {copy.privacy.points.map((point, idx) => {
                const Icon = PRIVACY_ICONS[idx % PRIVACY_ICONS.length] ?? BadgeCheck;
                return (
                  <div
                    key={point}
                    className="flex items-start gap-3.5 rounded-card border border-brand-blue/10 bg-brand-surface p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-status-success-bg text-status-success dark:bg-emerald-950/60 dark:text-emerald-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0 text-status-success dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-semibold leading-relaxed text-brand-ink dark:text-slate-200">
                        {point}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* G2. Staff & Compliance Portals (#portals) */}
        <section
          id="portals"
          aria-labelledby="portals-heading"
          className="cv-auto border-t border-brand-blue/10 bg-brand-surface py-14 dark:border-slate-800 dark:bg-slate-900/60 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-blue/20 bg-brand-cream px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide text-brand-blue dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.portals.heading}</span>
              </div>
              <h2
                id="portals-heading"
                className="mt-3 text-2xl font-black text-brand-blue dark:text-sky-200 sm:text-3xl"
              >
                {copy.portals.heading}
              </h2>
              <p className="mt-3 text-base text-brand-ink-muted dark:text-slate-300 sm:text-lg">
                {copy.portals.subheading}
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {/* Officer Portal Card */}
              <article className="flex flex-col justify-between rounded-card border-2 border-amber-300/80 bg-brand-cream p-6 shadow-sm transition-shadow hover:shadow-md dark:border-amber-500/40 dark:bg-slate-900">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-control bg-brand-saffron-light text-amber-700 ring-1 ring-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/40">
                      <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="rounded-full border border-amber-300 bg-brand-saffron-light px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-brand-blue-dark dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200">
                      Credit Officer
                    </span>
                  </div>
                  <h3 className="mt-4 text-xl font-black text-brand-blue dark:text-sky-200">
                    {copy.portals.officerTitle}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted dark:text-slate-300">
                    {copy.portals.officerDesc}
                  </p>
                </div>
                <div className="mt-6">
                  <Link
                    href="/officer/login"
                    className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-sm font-extrabold text-brand-blue-dark shadow-sm transition-colors hover:bg-brand-saffron-dark hover:text-white sm:w-auto"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.portals.officerCta}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>

              {/* Admin Portal Card */}
              <article className="flex flex-col justify-between rounded-card border-2 border-brand-blue/25 bg-brand-cream p-6 shadow-sm transition-shadow hover:shadow-md dark:border-sky-500/40 dark:bg-slate-900">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-control bg-brand-blue text-white ring-1 ring-brand-blue/30 dark:bg-sky-900 dark:text-sky-200 dark:ring-sky-500/40">
                      <KeyRound className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="rounded-full border border-brand-blue/25 bg-brand-blue/10 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-brand-blue dark:border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-200">
                      Compliance Admin
                    </span>
                  </div>
                  <h3 className="mt-4 text-xl font-black text-brand-blue dark:text-sky-200">
                    {copy.portals.adminTitle}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-ink-muted dark:text-slate-300">
                    {copy.portals.adminDesc}
                  </p>
                </div>
                <div className="mt-6">
                  <Link
                    href="/officer/login?role=admin"
                    className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-brand-blue-dark dark:bg-sky-700 dark:hover:bg-sky-600 sm:w-auto"
                  >
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.portals.adminCta}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* H. Final CTA Banner */}
        <section className="cv-auto px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl overflow-hidden rounded-[24px] bg-gradient-to-r from-brand-blue-dark via-brand-blue to-brand-blue-light px-6 py-12 text-center text-white shadow-xl sm:px-12">
            <h2 className="mx-auto max-w-3xl text-2xl font-black sm:text-3xl">
              {copy.finalCta.heading}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base text-white/85 sm:text-lg">
              {copy.finalCta.subtitle}
            </p>
            <div className="mt-7 flex min-h-[52px] flex-wrap items-center justify-center gap-4">
              {authLoading ? (
                <div
                  aria-hidden="true"
                  className="flex items-center gap-3"
                >
                  <span className="h-12 w-44 animate-pulse rounded-control bg-white/20" />
                  <span className="h-12 w-36 animate-pulse rounded-control bg-white/15" />
                </div>
              ) : isSignedIn ? (
                <>
                  <Link
                    href={dashboardTarget.href}
                    className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-saffron px-7 py-3.5 text-base font-extrabold text-brand-blue-dark shadow-md transition-colors hover:bg-brand-saffron-dark hover:text-white"
                  >
                    <span>{dashboardTarget.label}</span>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-white/20"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.nav.signOut}</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-saffron px-7 py-3.5 text-base font-extrabold text-brand-blue-dark shadow-md transition-colors hover:bg-brand-saffron-dark hover:text-white"
                  >
                    <span>{copy.nav.createAccount}</span>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex min-h-touch items-center justify-center rounded-control border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-white/20"
                  >
                    {copy.nav.borrowerSignIn}
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="contact" className="cv-auto border-t border-brand-blue/15 bg-brand-blue-dark text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-white text-sm font-black text-brand-blue">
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
                  {isSignedIn ? (
                    <li>
                      <Link href={dashboardTarget.href} className="hover:text-white hover:underline">
                        {dashboardTarget.label}
                      </Link>
                    </li>
                  ) : (
                    <>
                      <li>
                        <Link href="/login" className="hover:text-white hover:underline">
                          {copy.nav.borrowerSignIn}
                        </Link>
                      </li>
                      <li>
                        <Link href="/register" className="hover:text-white hover:underline">
                          {copy.nav.createAccount}
                        </Link>
                      </li>
                    </>
                  )}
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
                <ul className="mt-3 space-y-2.5 text-sm text-white/80">
                  <li>
                    <Link
                      href="/officer/login"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
                    >
                      <ShieldCheck className="h-4 w-4 text-brand-saffron" aria-hidden="true" />
                      <span>{copy.portals.officerCta}</span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/officer/login?role=admin"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
                    >
                      <KeyRound className="h-4 w-4 text-sky-300" aria-hidden="true" />
                      <span>{copy.portals.adminCta}</span>
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Interactive AI Assistant Modal (lazy-loaded on demand) */}
      {assistantOpen && (
        <LandingAssistantModal
          lang={lang}
          isSignedIn={isSignedIn}
          ctaHref={isSignedIn ? dashboardTarget.href : "/register"}
          ctaLabel={dashboardTarget.label}
          onClose={() => setAssistantOpen(false)}
        />
      )}
    </div>
  );
}
