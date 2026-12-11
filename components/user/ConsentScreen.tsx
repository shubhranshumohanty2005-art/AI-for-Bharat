"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckSquare,
  Clock,
  Eye,
  FileText,
  Lock,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  CONSENT_SCOPES,
  type ConsentScope,
  type Lang,
} from "@/lib/contracts";
import { getUiExtras, t } from "@/lib/i18n/ui";
import { speak, stopSpeaking } from "@/lib/voice/speech";

export interface ConsentScreenProps {
  lang: Lang;
  assistedActive: boolean;
  isSubmitting?: boolean;
  onConsentSubmit: (scopes: ConsentScope[]) => void;
}

const DATA_SCOPES: ConsentScope[] = ["upi_summary", "ledger", "bill_payments"];

export function ConsentScreen({
  lang,
  assistedActive,
  isSubmitting = false,
  onConsentSubmit,
}: ConsentScreenProps) {
  const ui = getUiExtras(lang);
  const [scopes, setScopes] = useState<Record<ConsentScope, boolean>>({
    upi_summary: true,
    ledger: true,
    bill_payments: true,
    assisted_help: assistedActive,
  });
  const [isReading, setIsReading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    if (assistedActive) {
      setScopes((prev) => ({ ...prev, assisted_help: true }));
    }
  }, [assistedActive]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const validityWindowText = useMemo(() => {
    const from = new Date();
    const to = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    const fmt = (d: Date) =>
      d.toLocaleDateString(
        lang === "hi" ? "hi-IN" : lang === "or" ? "or-IN" : "en-IN",
        { day: "numeric", month: "short", year: "numeric" }
      );
    return `${fmt(from)} — ${fmt(to)} (${ui.consent.validityRange})`;
  }, [lang, ui.consent.validityRange]);

  const toggleScope = (scope: ConsentScope) => {
    setWarning(null);
    setScopes((prev) => ({ ...prev, [scope]: !prev[scope] }));
  };

  const handleReadAloud = () => {
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
      return;
    }
    const summaryText = [
      t(lang, "consent.title"),
      t(lang, "consent.dataTypesLabel"),
      t(lang, "consent.dataTypesDesc"),
      t(lang, "consent.purposeLabel"),
      t(lang, "consent.purposeText"),
      t(lang, "consent.retentionLabel"),
      t(lang, "consent.retentionText", { days: 90 }),
      t(lang, "consent.whoCanSeeLabel"),
      t(lang, "consent.whoCanSeeText"),
    ].join(". ");

    setIsReading(true);
    const started = speak(summaryText, {
      lang,
      rate: 1.0,
      onEnd: () => setIsReading(false),
      onError: () => setIsReading(false),
    });
    if (!started) {
      setIsReading(false);
    }
  };

  const handleAgree = () => {
    const selected = CONSENT_SCOPES.filter((s) => scopes[s]);
    const hasCoreData = selected.some((s) => DATA_SCOPES.includes(s));
    if (!hasCoreData) {
      setWarning(t(lang, "consent.mustSelectScope"));
      return;
    }
    stopSpeaking();
    setIsReading(false);
    onConsentSubmit(selected);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-heading">
              {t(lang, "consent.title")}
            </h1>
            <p className="mt-1 text-base text-brand-ink-muted">
              {t(lang, "consent.subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={handleReadAloud}
            aria-pressed={isReading}
            className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control border-2 border-brand-blue bg-brand-cream px-4 py-2.5 text-sm font-extrabold text-brand-heading hover:bg-brand-muted dark:border-sky-300/40"
          >
            {isReading ? (
              <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isReading ? t(lang, "voice.stopReading") : t(lang, "voice.readAloud")}
            </span>
          </button>
        </div>

        {/* Plain-Language Consent Disclosures */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-3.5 dark:border-sky-300/20">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-brand-heading">
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, "consent.dataTypesLabel")}</span>
            </h2>
            <p className="mt-1 text-sm text-brand-ink">
              {t(lang, "consent.dataTypesDesc")}
            </p>
          </div>

          <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-3.5 dark:border-sky-300/20">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-brand-heading">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, "consent.purposeLabel")}</span>
            </h2>
            <p className="mt-1 text-sm text-brand-ink">
              {t(lang, "consent.purposeText")}
            </p>
          </div>

          <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-3.5 dark:border-sky-300/20">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-brand-heading">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, "consent.retentionLabel")}</span>
            </h2>
            <p className="mt-1 text-sm text-brand-ink">
              {t(lang, "consent.retentionText", { days: 90 })}{" "}
              {ui.consent.retentionAuditSuffix}
            </p>
          </div>

          <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-3.5 dark:border-sky-300/20">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-brand-heading">
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, "consent.whoCanSeeLabel")}</span>
            </h2>
            <p className="mt-1 text-sm text-brand-ink">
              {t(lang, "consent.whoCanSeeText")}
            </p>
          </div>
        </div>

        {/* Validity Window */}
        <div className="mt-3 flex items-center gap-2.5 rounded-control border border-status-info/30 bg-status-info-bg px-4 py-2.5 text-sm font-bold text-status-info">
          <CalendarClock className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            {ui.consent.validityTitle}: {validityWindowText}
          </span>
        </div>
      </section>

      {/* Granular Scope Toggles */}
      <section
        aria-labelledby="consent-scopes-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <h2
          id="consent-scopes-heading"
          className="text-lg font-extrabold text-brand-heading"
        >
          {ui.consent.scopesTitle}
        </h2>

        <div className="mt-3 space-y-3">
          {CONSENT_SCOPES.map((scope) => {
            const enabled = scopes[scope];
            return (
              <button
                key={scope}
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => toggleScope(scope)}
                className={`flex min-h-touch w-full items-start justify-between gap-3 rounded-control border-2 p-4 text-left transition-colors ${
                  enabled
                    ? "border-brand-blue bg-brand-blue/10 dark:border-sky-400 dark:bg-sky-400/10"
                    : "border-brand-blue/20 bg-brand-cream dark:border-sky-300/20"
                }`}
              >
                <div className="space-y-0.5">
                  <span className="block text-base font-extrabold text-brand-heading">
                    {t(lang, `consent.scopes.${scope}.label`)}
                  </span>
                  <span className="block text-sm text-brand-ink-muted">
                    {t(lang, `consent.scopes.${scope}.description`)}
                  </span>
                </div>
                <span
                  className={`mt-0.5 inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-sm font-extrabold ${
                    enabled
                      ? "bg-status-success-bg text-status-success"
                      : "bg-brand-muted text-brand-ink-muted"
                  }`}
                >
                  {enabled ? (
                    <CheckSquare className="h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Square className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{enabled ? "ON" : "OFF"}</span>
                </span>
              </button>
            );
          })}
        </div>

        {warning && (
          <p
            role="alert"
            className="mt-4 rounded-control border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
          >
            {warning}
          </p>
        )}

        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleAgree}
          className="mt-5 inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3.5 text-base font-extrabold text-white hover:bg-brand-blue-dark disabled:opacity-60"
        >
          <span>{t(lang, "consent.confirmCta")}</span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
