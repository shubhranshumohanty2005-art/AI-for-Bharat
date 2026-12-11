"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Globe,
  History,
  Home,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { LANGS, type Lang, type SyncStatus } from "@/lib/contracts";
import type { AssistedSessionState } from "@/lib/api/userClient";
import { getSyncLabel, getUiExtras, t } from "@/lib/i18n/ui";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export interface AppShellProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  syncStatus: SyncStatus;
  onRetrySync?: () => void;
  isOfflineSimulated?: boolean;
  onToggleOffline?: () => void;
  assistedSession?: AssistedSessionState | null;
  onEndAssistedSession?: () => void;
  hasActiveConsent?: boolean;
  onRequestWithdraw?: () => void;
  activeRoute?: "home" | "timeline";
  children: React.ReactNode;
}

function SyncPill({
  lang,
  syncStatus,
  onRetrySync,
}: {
  lang: Lang;
  syncStatus: SyncStatus;
  onRetrySync?: () => void;
}) {
  const ui = getUiExtras(lang);

  const badgeStyle: Record<SyncStatus, string> = {
    idle: "bg-status-success-bg text-status-success border-status-success/30",
    "saved-offline":
      "bg-status-warning-bg text-status-warning border-status-warning/40",
    sending: "bg-status-info-bg text-status-info border-status-info/30",
    sent: "bg-status-success-bg text-status-success border-status-success/30",
    failed: "bg-status-danger-bg text-status-danger border-status-danger/40",
  };

  const renderIcon = () => {
    switch (syncStatus) {
      case "idle":
        return <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case "saved-offline":
        return <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case "sending":
        return (
          <Loader2
            className="h-4 w-4 shrink-0 motion-safe:animate-spin"
            aria-hidden="true"
          />
        );
      case "sent":
        return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case "failed":
        return <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex flex-wrap items-center gap-2 rounded-control border px-3 py-1.5 text-sm font-semibold ${badgeStyle[syncStatus]}`}
    >
      {renderIcon()}
      <span>{getSyncLabel(lang, syncStatus)}</span>
      {(syncStatus === "failed" || syncStatus === "saved-offline") &&
        onRetrySync && (
          <button
            type="button"
            onClick={onRetrySync}
            className="inline-flex min-h-touch min-w-touch items-center gap-1 rounded-control bg-brand-surface px-2.5 py-1 text-sm font-bold text-brand-heading underline decoration-2 hover:bg-brand-muted"
            aria-label={ui.syncRetry}
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ui.syncRetry}</span>
          </button>
        )}
    </div>
  );
}

export function AppShell({
  lang,
  onLangChange,
  syncStatus,
  onRetrySync,
  isOfflineSimulated = false,
  onToggleOffline,
  assistedSession,
  onEndAssistedSession,
  hasActiveConsent = false,
  onRequestWithdraw,
  activeRoute = "home",
  children,
}: AppShellProps) {
  const ui = getUiExtras(lang);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV !== "test"
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  return (
    <div className="min-h-screen bg-brand-cream text-brand-ink">
      {/* Persistent Top Bar */}
      <header className="sticky top-0 z-30 border-b-2 border-brand-blue/15 bg-brand-surface shadow-sm dark:border-sky-300/20">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-blue font-bold text-white"
                aria-hidden="true"
              >
                CS
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-extrabold text-brand-heading">
                    {t(lang, "app.name")}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-control border border-status-warning/40 bg-brand-saffron-light px-2 py-0.5 text-xs font-extrabold tracking-wide text-brand-ink">
                    <ShieldAlert className="h-3.5 w-3.5 text-status-warning" aria-hidden="true" />
                    <span>{ui.syntheticBadge}</span>
                  </span>
                </div>
                <p className="text-xs text-brand-ink-muted">
                  {t(lang, "app.tagline")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ThemeToggle lang={lang} compact />

              {/* Persistent Language Switcher */}
              <div
                role="group"
                aria-label={t(lang, "lang.switchLabel")}
                className="flex items-center gap-1 rounded-control border border-brand-blue/20 bg-brand-cream p-1 dark:border-sky-300/25"
              >
                <Globe
                  className="ml-1.5 h-4 w-4 text-brand-heading"
                  aria-hidden="true"
                />
                {LANGS.map((code) => {
                  const active = lang === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onLangChange(code)}
                      aria-pressed={active}
                      className={`min-h-touch min-w-touch rounded-control px-3 py-2 text-sm font-bold transition-colors ${
                        active
                          ? "bg-brand-blue text-white"
                          : "text-brand-heading hover:bg-brand-muted"
                      }`}
                    >
                      {ui.languageButtons[code]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Persistent Nav + Sync Status + Withdraw */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <nav aria-label="Primary navigation" className="flex flex-wrap gap-2">
              <Link
                href="/"
                className={`inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control border px-3 py-2 text-sm font-bold ${
                  activeRoute === "home"
                    ? "border-brand-blue bg-brand-blue text-white"
                    : "border-brand-blue/25 bg-brand-surface text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
                }`}
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t(lang, "nav.home")}</span>
              </Link>
              <Link
                href="/timeline"
                className={`inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control border px-3 py-2 text-sm font-bold ${
                  activeRoute === "timeline"
                    ? "border-brand-blue bg-brand-blue text-white"
                    : "border-brand-blue/25 bg-brand-surface text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
                }`}
              >
                <History className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{ui.navTimeline}</span>
              </Link>
              <Link
                href="/officer"
                className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Officer Portal</span>
              </Link>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <SyncPill
                lang={lang}
                syncStatus={syncStatus}
                onRetrySync={onRetrySync}
              />

              {onToggleOffline && (
                <button
                  type="button"
                  onClick={onToggleOffline}
                  aria-pressed={isOfflineSimulated}
                  className="inline-flex min-h-touch min-w-touch items-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-cream px-3 py-2 text-sm font-semibold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
                >
                  {isOfflineSimulated ? (
                    <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {isOfflineSimulated ? ui.syncGoOnline : ui.syncSimulateOffline}
                  </span>
                </button>
              )}

              {hasActiveConsent && onRequestWithdraw && (
                <button
                  type="button"
                  onClick={onRequestWithdraw}
                  className="inline-flex min-h-touch min-w-touch items-center gap-1.5 rounded-control border-2 border-status-danger bg-status-danger-bg px-3 py-2 text-sm font-bold text-status-danger hover:bg-red-700 hover:text-white dark:hover:bg-red-600"
                >
                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{ui.withdraw.buttonLabel}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Persistent High-Visibility Assisted Mode Banner */}
        {assistedSession?.active && (
          <div
            role="region"
            aria-label={t(lang, "assisted.bannerTitle")}
            className="border-t-2 border-brand-saffron-dark bg-brand-saffron px-4 py-2.5 text-brand-blue-dark"
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-extrabold">
                <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {ui.assisted.bannerPrefix} {assistedSession.helperId}
                </span>
                <span className="rounded-control bg-white/90 px-2 py-0.5 text-sm font-bold text-[#071D40]">
                  {ui.assisted.centrePrefix}: {assistedSession.centreCode}
                </span>
              </div>
              {onEndAssistedSession && (
                <button
                  type="button"
                  onClick={onEndAssistedSession}
                  className="inline-flex min-h-touch min-w-touch items-center gap-1.5 rounded-control bg-brand-blue px-3 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark"
                >
                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t(lang, "assisted.endLabel")}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>

      <footer className="mx-auto max-w-3xl px-4 pb-8 pt-2">
        <div
          role="note"
          className="flex items-center justify-center gap-2 rounded-card border border-brand-blue/15 bg-brand-surface px-4 py-3 text-center text-sm font-semibold text-brand-heading dark:border-sky-300/20"
        >
          <ShieldAlert
            className="h-4 w-4 shrink-0 text-status-warning"
            aria-hidden="true"
          />
          <span>
            {ui.syntheticBadge}: {ui.syntheticDisclaimer}
          </span>
        </div>
      </footer>
    </div>
  );
}
