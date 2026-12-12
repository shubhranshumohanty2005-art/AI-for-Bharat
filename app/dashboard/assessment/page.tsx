"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCheck2,
  Loader2,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { formatSmsSummary, getBandLabel } from "@/lib/i18n/ui";
import { useBorrower } from "@/components/dashboard/BorrowerContext";

export default function AssessmentPage() {
  const { lang, session, activeConsent, activeCase, profile, busy, runAssessment } = useBorrower();
  const copy = getRedesignCopy(lang).dashboard.assessment;
  const [copied, setCopied] = useState(false);

  const clampedScore = profile?.score ?? 0;
  const smsText =
    profile && activeCase
      ? formatSmsSummary(lang, {
          band: profile.band,
          score: profile.score,
          status: activeCase.status,
          caseId: activeCase.id,
        })
      : "";

  async function handleCopy() {
    if (!smsText) return;
    try {
      await navigator.clipboard.writeText(smsText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleDownloadReport() {
    if (!profile) return;
    const lines = [
      "CREDITSETU LITE — ILLUSTRATIVE CASH-FLOW READINESS REPORT",
      "===========================================================",
      "DISCLAIMER: Based on SYNTHETIC DATA. NOT a real CIBIL score or lender approval.",
      `Applicant: ${session?.fullName ?? "Borrower"} (${profile.personaRef})`,
      `Assessment Date: ${new Date(profile.builtAt).toLocaleString()}`,
      `Data Sufficient: ${profile.dataSufficient ? "Yes" : "No (Routed to Human Officer)"}`,
      `Sources Consented: ${profile.sourcesUsed.join(", ")}`,
      `Readiness Score: ${profile.score !== null ? `${profile.score}/100 (${profile.band})` : "Not Scored (Insufficient Data)"}`,
      "",
      "Factor Breakdown:",
      ...(profile.subScores ?? []).map(
        (s) => `- ${copy.factorNames[s.factor]} (${Math.round(s.weight * 100)}%): ${s.rawScore}/100`
      ),
      "",
      "Reason Codes:",
      ...profile.reasons.map((r) => `- ${r.code} (${r.direction})`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `creditsetu-readiness-${profile.personaRef}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* 4.1 Assessment Introduction */}
      <section className="space-y-4 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-status-warning">
              Let&apos;s understand your financial habits.
            </p>
            <h1 className="text-2xl font-black text-brand-heading">{copy.heading}</h1>
            <p className="mt-1 text-xs font-bold text-status-warning">
              Illustrative Cash-Flow Readiness based on synthetic data. This is NOT a real CIBIL score or a lender approval.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {profile && (
              <button
                type="button"
                onClick={handleDownloadReport}
                className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2.5 text-sm font-bold text-brand-heading hover:bg-brand-cream dark:border-sky-300/25"
              >
                <Download className="h-4 w-4" />
                Download Report
              </button>
            )}
            {activeConsent && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAssessment()}
                className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-saffron px-5 py-2.5 text-sm font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <TrendingUp className="h-4 w-4" />}
                {profile ? copy.rerunBtn : copy.runAssessmentBtn}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-control bg-brand-cream p-3">
            <strong className="text-brand-heading">What is used:</strong> Only synthetic UPI summaries, business ledger &amp; bill records you consent to.
          </div>
          <div className="rounded-control bg-brand-cream p-3">
            <strong className="text-brand-heading">How it is calculated:</strong> Weighted 30% stability, 25% inflow/outflow, 20% savings, 15% bills, 10% diversity.
          </div>
          <div className="rounded-control bg-brand-cream p-3">
            <strong className="text-brand-heading">Minimum data gate:</strong> Requires &ge; 3 months &amp; &ge; 2 consented sources — never fabricates a score.
          </div>
        </div>

        {!activeConsent ? (
          <div className="rounded-control border-2 border-brand-saffron bg-brand-saffron-light p-5">
            <h2 className="text-base font-extrabold text-brand-heading">{copy.consentRequiredTitle}</h2>
            <p className="mt-1 text-sm text-brand-ink">{copy.consentRequiredDesc}</p>
            <Link
              href="/dashboard/consent"
              className="mt-4 inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-2.5 text-sm font-extrabold text-white"
            >
              <FileCheck2 className="h-4 w-4" />
              {copy.goConsentBtn}
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-brand-ink-muted">{copy.sourcesUsed}:</span>
            {activeConsent.scopes.map((s) => (
              <span key={s} className="rounded bg-brand-cream px-2.5 py-0.5 text-xs font-bold text-brand-heading">
                {s}
              </span>
            ))}
            {profile && (
              <span className="ml-auto text-xs font-semibold text-brand-ink-muted">
                Assessed: {new Date(profile.builtAt).toLocaleString()}
              </span>
            )}
          </div>
        )}
      </section>

      {profile && (
        <>
          {profile.degraded && (
            <div className="flex items-center gap-2 rounded-card border border-status-warning bg-status-warning-bg p-4 text-sm font-bold text-status-warning">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>{copy.degradedWarning}</span>
            </div>
          )}

          {!profile.dataSufficient || profile.score === null ? (
            <section className="rounded-card border-2 border-status-warning bg-status-warning-bg p-6">
              <h2 className="text-xl font-black text-brand-heading">{copy.insufficientTitle}</h2>
              <p className="mt-2 text-sm font-semibold text-brand-ink">{copy.insufficientDesc}</p>
            </section>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Circular Gauge Card */}
              <section className="flex flex-col items-center justify-center rounded-card border border-brand-blue/15 bg-brand-surface p-6 text-center shadow-sm dark:border-sky-300/20">
                <div className="relative flex h-40 w-40 items-center justify-center">
                  <svg viewBox="0 0 120 120" className="h-40 w-40 -rotate-90">
                    <circle cx="60" cy="60" r="50" fill="none" className="stroke-brand-muted" strokeWidth="12" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      className="stroke-brand-heading"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={314}
                      strokeDashoffset={314 - (clampedScore / 100) * 314}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-black text-brand-heading">{profile.score}</span>
                    <span className="text-xs font-bold text-brand-ink-muted">/ 100</span>
                  </div>
                </div>
                {profile.band && (
                  <span className="mt-3 rounded-full bg-brand-saffron px-4 py-1 text-sm font-black text-brand-blue-dark">
                    {profile.band} · {getBandLabel(lang, profile.band)}
                  </span>
                )}
                <p className="mt-3 flex items-center gap-1 text-xs font-bold text-status-warning">
                  <ShieldAlert className="h-4 w-4" />
                  Synthetic Cash-Flow Readiness (Not CIBIL)
                </p>
              </section>

              {/* 5-Factor Breakdown */}
              <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20 lg:col-span-2">
                <h2 className="text-lg font-extrabold text-brand-heading">{copy.factorsTitle}</h2>
                <div className="mt-4 space-y-4">
                  {(profile.subScores ?? []).map((f) => (
                    <div key={f.factor}>
                      <div className="flex justify-between text-sm font-bold">
                        <span className="text-brand-heading">
                          {copy.factorNames[f.factor]} ({Math.round(f.weight * 100)}%)
                        </span>
                        <span className="text-brand-ink">{f.rawScore}/100</span>
                      </div>
                      <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-brand-muted">
                        <div
                          className="h-full rounded-full bg-brand-blue transition-[width] dark:bg-sky-400"
                          style={{ width: `${Math.min(100, Math.max(4, f.rawScore))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* SMS Summary */}
          {smsText && (
            <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold text-brand-heading">{copy.smsTitle}</h2>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control bg-brand-cream px-3 py-1.5 text-xs font-extrabold text-brand-heading hover:bg-brand-muted"
                >
                  {copied ? <Check className="h-4 w-4 text-status-success" /> : <Copy className="h-4 w-4" />}
                  {copied ? copy.copied : copy.copySms}
                </button>
              </div>
              <p className="mt-2 rounded-control bg-brand-cream p-3 font-mono text-xs text-brand-ink">
                {smsText}
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
