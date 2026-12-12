"use client";

import React, { memo, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  CloudOff,
  Compass,
  FileCheck2,
  Globe,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  LogOut,
  Menu,
  Mic,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { LANGS, type Lang, type SyncStatus } from "@/lib/contracts";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { getSyncLabel, getUiExtras } from "@/lib/i18n/ui";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";
import { useAuth } from "@/components/auth/AuthProvider";
import { useBorrower, useBorrowerSync } from "@/components/dashboard/BorrowerContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const CompleteProfileCard = dynamic(
  () =>
    import("@/components/auth/CompleteProfileCard").then(
      (mod) => mod.CompleteProfileCard
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-heading">
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm dark:border-sky-300/20">
          <Loader2 className="h-5 w-5 animate-spin text-brand-heading" aria-hidden="true" />
          <span className="font-bold">Loading Profile Setup...</span>
        </div>
      </div>
    ),
  }
);

const SyncBadge = memo(function SyncBadge({
  lang,
  status,
  onRetry,
}: {
  lang: Lang;
  status: SyncStatus;
  onRetry: () => void;
}) {
  const styles: Record<SyncStatus, string> = {
    idle: "border-status-success/30 bg-status-success-bg text-status-success",
    "saved-offline": "border-status-warning/40 bg-status-warning-bg text-status-warning",
    sending: "border-status-info/30 bg-status-info-bg text-status-info",
    sent: "border-status-success/30 bg-status-success-bg text-status-success",
    failed: "border-status-danger/40 bg-status-danger-bg text-status-danger",
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex min-h-touch items-center gap-1.5 rounded-control border px-3 py-1.5 text-xs font-bold ${styles[status]}`}
    >
      {status === "saved-offline" && <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {status === "sending" && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />}
      {(status === "idle" || status === "sent") && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>{getSyncLabel(lang, status)}</span>
      {(status === "failed" || status === "saved-offline") && (
        <button
          type="button"
          onClick={onRetry}
          className="ml-1 inline-flex items-center gap-1 rounded bg-brand-surface px-2 py-0.5 text-xs font-extrabold text-brand-heading underline"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          Sync
        </button>
      )}
    </div>
  );
});

const DashboardSyncControls = memo(function DashboardSyncControls({
  lang,
  goOnlineLabel,
  testOfflineLabel,
  notificationsLabel,
  noNotificationsLabel,
}: {
  lang: Lang;
  goOnlineLabel: string;
  testOfflineLabel: string;
  notificationsLabel: string;
  noNotificationsLabel: string;
}) {
  const {
    syncStatus,
    offlineSimulated,
    toggleOfflineSimulation,
    retrySync,
    notifications,
  } = useBorrowerSync();
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <>
      <SyncBadge lang={lang} status={syncStatus} onRetry={() => void retrySync()} />

      <button
        type="button"
        onClick={toggleOfflineSimulation}
        aria-pressed={offlineSimulated}
        className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-cream px-3 py-1.5 text-xs font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
      >
        {offlineSimulated ? (
          <Wifi className="h-4 w-4" aria-hidden="true" />
        ) : (
          <WifiOff className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{offlineSimulated ? goOnlineLabel : testOfflineLabel}</span>
      </button>

      {/* Notifications */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setNotifOpen((o) => !o)}
          aria-label={notificationsLabel}
          className="relative inline-flex min-h-touch min-w-touch items-center justify-center rounded-control border border-brand-blue/20 bg-brand-surface text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {notifications.length > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-saffron" />
          )}
        </button>
        {notifOpen && (
          <div className="absolute right-0 z-50 mt-2 w-72 rounded-card border border-brand-blue/15 bg-brand-surface p-3 shadow-lg dark:border-sky-300/25">
            <p className="text-xs font-extrabold uppercase text-brand-heading">
              {notificationsLabel}
            </p>
            <div className="mt-2 space-y-2">
              {notifications.length === 0 ? (
                <p className="text-xs text-brand-ink-muted">{noNotificationsLabel}</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="rounded-lg bg-brand-cream p-2 text-xs">
                    <p className="font-semibold text-brand-ink">{n.text}</p>
                    <p className="text-[11px] text-brand-ink-muted">{n.time}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
});

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const auth = useAuth();
  const {
    session,
    lang,
    setLang,
    assistedSession,
    endAssisted,
    casesError,
    refreshCases,
    error,
    clearError,
    logout,
  } = useBorrower();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useLocaleLoaded(lang);
  const copy = getRedesignCopy(lang);
  const ui = getUiExtras(lang);

  const navItems = useMemo(
    () => [
      { href: "/dashboard", label: copy.dashboard.sidebar.overview, icon: LayoutDashboard },
      { href: "/dashboard/credit-profile", label: copy.dashboard.sidebar.creditProfile, icon: User },
      { href: "/dashboard/ai-explainer", label: copy.dashboard.sidebar.aiExplainer, icon: Sparkles },
      { href: "/dashboard/assessment", label: copy.dashboard.sidebar.assessment, icon: TrendingUp },
      { href: "/dashboard/recommendations", label: copy.dashboard.sidebar.recommendations, icon: Lightbulb },
      { href: "/dashboard/schemes", label: copy.dashboard.sidebar.schemes, icon: Compass },
      { href: "/dashboard/applications", label: copy.dashboard.sidebar.applications, icon: ClipboardList },
      { href: "/dashboard/consent", label: copy.dashboard.sidebar.consent, icon: FileCheck2 },
      { href: "/dashboard/voice-assistant", label: copy.dashboard.sidebar.voiceAssistant, icon: Mic },
      { href: "/dashboard/settings", label: copy.dashboard.sidebar.settings, icon: Settings },
    ],
    [copy]
  );

  if (auth.loading || !auth.user || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-heading">
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm dark:border-sky-300/20">
          <Loader2 className="h-5 w-5 animate-spin text-brand-heading" aria-hidden="true" />
          <span className="font-bold">Loading CreditSetu Dashboard...</span>
        </div>
      </div>
    );
  }

  const effectiveRole = auth.role ?? auth.profile?.role ?? "user";
  if (effectiveRole !== "user") {
    const staffHref = effectiveRole === "admin" ? "/admin/dashboard" : "/officer/dashboard";
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4 text-brand-ink">
        <div className="max-w-md space-y-4 rounded-card border border-brand-blue/20 bg-brand-surface p-6 text-center shadow-sm dark:border-sky-300/20">
          <h1 className="text-xl font-black text-brand-heading">Borrower Role Required</h1>
          <p className="text-sm text-brand-ink-muted">
            You are signed in with staff role <code>{effectiveRole}</code>. The Borrower Dashboard is restricted to borrower accounts.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href={staffHref}
              className="inline-flex min-h-touch items-center rounded-control bg-brand-blue px-4 py-2 text-sm font-bold text-white"
            >
              Open {effectiveRole === "admin" ? "Admin" : "Officer"} Portal
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex min-h-touch items-center rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-bold text-brand-heading dark:border-sky-300/25"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (auth.needsProfileCompletion) {
    return (
      <CompleteProfileCard
        lang={lang}
        onLangChange={setLang}
        onSignOut={() => void logout()}
      />
    );
  }

  return (
    <div className={`min-h-screen bg-brand-cream text-brand-ink ${session.highContrastText ? "font-semibold" : ""}`}>
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Dashboard Sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-brand-blue/15 bg-[#0B2A5B] text-white transition-transform duration-200 dark:border-sky-300/15 dark:bg-[#07152E] lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-saffron text-base font-black text-brand-blue-dark">
              CS
            </span>
            <div>
              <p className="text-base font-extrabold leading-tight">CreditSetu Lite</p>
              <p className="text-xs text-amber-200">Borrower Readiness</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`flex min-h-touch items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-bold transition-colors ${
                  active
                    ? "bg-brand-saffron text-brand-blue-dark shadow-sm"
                    : "text-slate-100 hover:bg-white/10"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/15 p-3 space-y-2">
          <Link
            href="/officer/login"
            className="flex min-h-touch items-center gap-2 rounded-control border border-white/20 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-saffron" aria-hidden="true" />
            <span>{copy.nav.officerLogin}</span>
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex min-h-touch w-full items-center gap-3 rounded-control bg-white/10 px-3.5 py-2.5 text-sm font-bold text-white hover:bg-red-600/80"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.dashboard.sidebar.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-brand-blue/15 bg-brand-surface dark:border-sky-300/15">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-control border border-brand-blue/20 bg-brand-cream text-brand-heading dark:border-sky-300/25 lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <p className="text-base font-extrabold text-brand-heading sm:text-lg">
                  {copy.dashboard.topbar.welcomePrefix} {session.fullName}
                  {copy.dashboard.topbar.welcomeSuffix}
                </p>
                <p className="text-xs font-semibold text-brand-ink-muted">
                  Persona: {session.personaRef} · {copy.auth.categories[session.userCategory]} ·{" "}
                  <span className="text-status-warning">SYNTHETIC DATA</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ThemeToggle lang={lang} />

              {/* Language Switcher */}
              <div
                role="group"
                aria-label="Language selector"
                className="flex items-center gap-1 rounded-control border border-brand-blue/20 bg-brand-cream p-1 dark:border-sky-300/25"
              >
                <Globe className="ml-1.5 h-4 w-4 text-brand-heading" aria-hidden="true" />
                {LANGS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    aria-pressed={lang === code}
                    className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                      lang === code
                        ? "bg-brand-blue text-white"
                        : "text-brand-heading hover:bg-brand-muted"
                    }`}
                  >
                    {ui.languageButtons[code].split(" ")[0]}
                  </button>
                ))}
              </div>

              <DashboardSyncControls
                lang={lang}
                goOnlineLabel={copy.dashboard.topbar.goOnline}
                testOfflineLabel={copy.dashboard.topbar.testOffline}
                notificationsLabel={copy.dashboard.topbar.notifications}
                noNotificationsLabel={copy.dashboard.topbar.noNotifications}
              />
            </div>
          </div>

          {assistedSession?.active && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-saffron-dark/40 bg-brand-saffron px-4 py-2 text-xs font-extrabold text-brand-blue-dark sm:px-6">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Assisted by {assistedSession.helperId} (Centre {assistedSession.centreCode}) — Helper has no wider data access
                </span>
              </div>
              <button
                type="button"
                onClick={() => void endAssisted()}
                className="rounded-lg bg-brand-blue px-2.5 py-1 text-xs font-bold text-white"
              >
                End Assisted Mode
              </button>
            </div>
          )}
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          {casesError && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
            >
              <span>Unable to sync your cases: {casesError}</span>
              <button
                type="button"
                onClick={() => void refreshCases()}
                className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/40 bg-brand-surface px-3 py-1 text-xs font-extrabold text-status-danger hover:bg-brand-muted"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-card border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={clearError}
                className="rounded px-2 py-1 text-xs underline"
              >
                Dismiss
              </button>
            </div>
          )}
          <React.Fragment key="dashboard-children">{children}</React.Fragment>
          <footer className="mt-10 rounded-card border border-brand-blue/15 bg-brand-surface px-4 py-3 text-center text-xs font-semibold text-brand-heading dark:border-sky-300/20">
            <ShieldAlert className="mr-1.5 inline h-4 w-4 text-status-warning" aria-hidden="true" />
            {copy.dashboard.overview.notCibilWarning}
          </footer>
        </main>
      </div>
    </div>
  );
}
