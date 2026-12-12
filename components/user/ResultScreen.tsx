"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Info,
  Send,
  ShieldAlert,
  Square,
  TrendingUp,
} from "lucide-react";
import type {
  CaseStatus,
  CashflowProfile,
  Explanation,
  Lang,
  SchemeMatch,
  ScoreBand,
} from "@/lib/contracts";
import { PARTNER_LENDERS } from "@/lib/api/userClient";
import {
  formatSmsSummary,
  getBandLabel,
  getReasonLabel,
  getUiExtras,
  t,
} from "@/lib/i18n/ui";
import { StepProgress } from "@/components/user/StepProgress";

export interface ResultScreenProps {
  lang: Lang;
  caseId?: string | null;
  caseStatus?: CaseStatus;
  profile: CashflowProfile;
  explanation: Explanation;
  schemes: SchemeMatch[];
  isSubmittingReferral?: boolean;
  onSendForOfficerReview: (lenderRef: string) => void;
}

const BAND_STYLE: Record<ScoreBand, string> = {
  EARLY: "border-status-warning bg-status-warning-bg text-status-warning",
  BUILDING: "border-status-info bg-status-info-bg text-status-info",
  READY: "border-status-success bg-status-success-bg text-status-success",
  STRONG: "border-brand-blue bg-brand-blue text-white",
};

function ReadinessGauge({
  score,
  band,
  lang,
}: {
  score: number | null;
  band: ScoreBand | null;
  lang: Lang;
}) {
  const ui = getUiExtras(lang);
  const clamped = score === null ? 0 : Math.max(0, Math.min(100, score));
  const radius = 54;
  const circumference = Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        role="progressbar"
        aria-label={ui.result.readinessTitle}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score ?? 0}
        className="relative flex flex-col items-center"
      >
        <svg viewBox="0 0 140 82" className="h-32 w-56" aria-hidden="true">
          <path
            d="M 16 70 A 54 54 0 0 1 124 70"
            fill="none"
            className="stroke-brand-muted"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M 16 70 A 54 54 0 0 1 124 70"
            fill="none"
            className="stroke-brand-heading"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="-mt-12 text-center">
          <span className="block text-3xl font-extrabold text-brand-heading">
            {score !== null ? score : "--"}
          </span>
          <span className="block text-xs font-bold text-brand-ink-muted">
            {score !== null ? ui.result.outOf100 : ui.result.scoreUnavailable}
          </span>
        </div>
      </div>

      {band && (
        <span
          className={`inline-flex items-center gap-1.5 rounded-control border-2 px-3.5 py-1 text-sm font-extrabold ${BAND_STYLE[band]}`}
        >
          <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {band} · {getBandLabel(lang, band)}
          </span>
        </span>
      )}
    </div>
  );
}

export function ResultScreen({
  lang,
  caseId,
  caseStatus = "PROFILE_BUILT",
  profile,
  explanation,
  schemes,
  isSubmittingReferral = false,
  onSendForOfficerReview,
}: ResultScreenProps) {
  const ui = getUiExtras(lang);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [selectedLender, setSelectedLender] = useState(
    PARTNER_LENDERS[0]?.name ?? "Odisha Gramya Bank — Cuttack SME Desk"
  );

  const smsText = (
    explanation.smsSummary && explanation.smsSummary.length <= 300
      ? explanation.smsSummary
      : formatSmsSummary(lang, {
          caseId: caseId ?? "CASE",
          band: profile.band,
          score: profile.score,
          status: caseStatus,
        })
  ).slice(0, 300);

  const handleCopySms = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(smsText);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
    }
  };

  const toggleChecklist = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      <StepProgress lang={lang} currentStep={3} />

      {/* Synthetic Disclaimer & Readiness Gauge */}
      <section className="rounded-card border-2 border-brand-blue/20 bg-brand-surface p-5 shadow-sm dark:border-sky-300/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold text-brand-heading">
            {ui.result.title}
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-control border border-brand-saffron-dark bg-brand-saffron px-3 py-1 text-xs font-extrabold text-brand-blue-dark">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ui.syntheticBadge}</span>
          </span>
        </div>

        <p
          role="note"
          className="mt-3 rounded-control border border-brand-saffron-dark/40 bg-brand-saffron-light px-3.5 py-2.5 text-sm font-bold text-brand-ink"
        >
          {ui.syntheticDisclaimer} · {t(lang, "disclaimer.notLegalScore")}
        </p>

        <div className="mt-5">
          <ReadinessGauge
            score={profile.score}
            band={profile.band}
            lang={lang}
          />
        </div>

        {/* Partial Consent Notice */}
        {profile.degraded && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-control border border-status-warning bg-status-warning-bg p-3.5 text-sm font-bold text-status-warning"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ui.result.partialConsentNotice}</span>
          </div>
        )}

        {/* Reason Chips */}
        <div className="mt-5">
          <h2 className="text-base font-extrabold text-brand-heading">
            {ui.result.reasonsTitle}
          </h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {(explanation.reasons.length > 0
              ? explanation.reasons
              : profile.reasons.map((r) => ({
                  code: r.code,
                  plain_text: getReasonLabel(lang, r.code),
                }))
            ).map((r) => (
              <span
                key={r.code}
                className="inline-flex items-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-cream px-3 py-1.5 text-sm font-semibold text-brand-ink dark:border-sky-300/25"
              >
                <Info
                  className="h-4 w-4 shrink-0 text-brand-heading"
                  aria-hidden="true"
                />
                <span>{r.plain_text || getReasonLabel(lang, r.code)}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Scheme Eligibility Cards */}
      <section
        aria-labelledby="schemes-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <h2
          id="schemes-heading"
          className="flex items-center gap-2 text-lg font-extrabold text-brand-heading"
        >
          <Award className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{ui.result.schemesTitle}</span>
        </h2>

        <div className="mt-3 space-y-3">
          {schemes.map((scheme) => (
            <div
              key={scheme.id}
              className="rounded-control border-2 border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-brand-heading">
                  {scheme.name}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-control px-2.5 py-1 text-xs font-extrabold ${
                    scheme.eligible
                      ? "bg-status-success-bg text-status-success"
                      : "bg-status-warning-bg text-status-warning"
                  }`}
                >
                  {scheme.eligible ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {scheme.eligible
                      ? ui.result.mayBeEligible
                      : ui.result.notYetEligible}
                  </span>
                </span>
              </div>
              <p className="mt-1 text-sm font-medium text-brand-ink-muted">
                {scheme.mayBeEligibleLabel}
              </p>

              <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div>
                  <span className="font-extrabold text-status-success">
                    {ui.result.criteriaMet}:
                  </span>
                  <ul className="mt-1 list-disc pl-4 text-brand-ink">
                    {scheme.criteriaMet.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <span className="font-extrabold text-status-warning">
                    {ui.result.criteriaMissing}:
                  </span>
                  <ul className="mt-1 list-disc pl-4 text-brand-ink">
                    {scheme.criteriaMissing.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 90-Day Next-Step Checklist */}
      <section
        aria-labelledby="checklist-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <h2
          id="checklist-heading"
          className="text-lg font-extrabold text-brand-heading"
        >
          {ui.result.checklistTitle}
        </h2>
        <div className="mt-3 space-y-2.5">
          {explanation.next_steps.map((step) => {
            const done = Boolean(checkedSteps[step.id]);
            return (
              <button
                key={step.id}
                type="button"
                role="checkbox"
                aria-checked={done}
                onClick={() => toggleChecklist(step.id)}
                className={`flex min-h-touch w-full items-start gap-3 rounded-control border-2 p-3.5 text-left transition-colors ${
                  done
                    ? "border-status-success bg-status-success-bg/50"
                    : "border-brand-blue/15 bg-brand-cream hover:bg-brand-muted dark:border-sky-300/20"
                }`}
              >
                {done ? (
                  <CheckSquare
                    className="mt-0.5 h-5 w-5 shrink-0 text-status-success"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className="mt-0.5 h-5 w-5 shrink-0 text-brand-heading"
                    aria-hidden="true"
                  />
                )}
                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-base font-extrabold ${
                        done
                          ? "text-brand-ink-muted line-through"
                          : "text-brand-heading"
                      }`}
                    >
                      {step.title}
                    </span>
                    <span className="rounded-control border border-brand-blue/20 bg-brand-surface px-2 py-0.5 text-xs font-bold text-brand-heading dark:border-sky-300/25">
                      {ui.result.effortLabels[step.effort]}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-brand-ink-muted">
                    {step.why}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SMS-Style Summary (<= 300 chars) */}
      <section
        aria-labelledby="sms-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="sms-heading" className="text-base font-extrabold text-brand-heading">
            {ui.result.smsTitle}
          </h2>
          <span className="text-xs font-bold text-brand-ink-muted">
            {smsText.length}/300 {ui.result.smsCharsLabel}
          </span>
        </div>

        <div className="mt-2.5 rounded-control border border-brand-blue/20 bg-brand-cream p-3.5 font-mono text-sm text-brand-ink dark:border-sky-300/25">
          {smsText}
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={handleCopySms}
            className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control border-2 border-brand-blue bg-brand-surface px-4 py-2 text-sm font-extrabold text-brand-heading hover:bg-brand-muted dark:border-sky-300/40"
          >
            {copied ? (
              <Check
                className="h-4 w-4 shrink-0 text-status-success"
                aria-hidden="true"
              />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copied ? ui.result.copiedSms : ui.result.copySms}</span>
          </button>
          <span
            aria-live="polite"
            className="text-sm font-bold text-status-success"
          >
            {copied ? ui.result.copiedSms : ""}
          </span>
        </div>
      </section>

      {/* Send it — Send for Officer Review */}
      <section
        aria-labelledby="send-officer-heading"
        className="rounded-card border-2 border-brand-blue bg-brand-surface p-5 shadow-sm dark:border-sky-300/40"
      >
        <h2
          id="send-officer-heading"
          className="text-lg font-extrabold text-brand-heading"
        >
          {ui.result.sendToOfficerTitle}
        </h2>

        <div className="mt-3">
          <label
            htmlFor="lender-select"
            className="mb-1.5 block text-sm font-bold text-brand-heading"
          >
            {ui.result.lenderLabel}
          </label>
          <select
            id="lender-select"
            value={selectedLender}
            onChange={(e) => setSelectedLender(e.target.value)}
            className="min-h-touch w-full rounded-control border-2 border-brand-blue/30 bg-brand-cream px-3.5 py-2.5 text-base font-semibold text-brand-ink dark:border-sky-300/25"
          >
            {PARTNER_LENDERS.map((lender) => (
              <option key={lender.id} value={lender.name}>
                {lender.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={isSubmittingReferral}
          onClick={() => onSendForOfficerReview(selectedLender)}
          className="mt-4 inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-saffron px-6 py-4 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
        >
          <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{ui.result.sendItButton}</span>
        </button>
      </section>
    </div>
  );
}
