"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckSquare,
  FileWarning,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Square,
  TrendingUp,
} from "lucide-react";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { getReasonLabel, getUiExtras } from "@/lib/i18n/ui";
import { useBorrower } from "@/components/dashboard/BorrowerContext";
import { ScoreGauge } from "@/components/ui/ScoreGauge";

const TRACKER_ACTIONS = [
  { id: "trk-bills", label: "Pay electricity & mobile bills on time for 3 consecutive months" },
  { id: "trk-upi", label: "Route daily shop/work receipts through one consistent UPI ID" },
  { id: "trk-save", label: "Keep a positive monthly net savings buffer of at least 10%" },
  { id: "trk-enq", label: "Avoid submitting multiple simultaneous loan enquiries" },
] as const;

export default function CreditProfilePage() {
  const { lang, session, profile, explanation, casesLoading, casesError, refreshCases } =
    useBorrower();
  const copy = getRedesignCopy(lang).dashboard.creditProfile;
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  const storageKey = session ? `creditsetu_tracker_${session.userId}` : null;

  useEffect(() => {
    if (typeof window === "undefined" || !storageKey) return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) setCompletedIds(JSON.parse(raw) as string[]);
    } catch {
      // ignore
    }
  }, [storageKey]);

  function toggleTracker(id: string) {
    setCompletedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (typeof window !== "undefined" && storageKey) {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      }
      return next;
    });
  }

  const bureauLabel = profile?.bureauScenario
    ? profile.bureauScenario.replace("_", " ")
    : "THIN FILE / NO RECORD";

  return (
    <div className="space-y-6">
      {casesLoading && (
        <div
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-brand-blue/15 bg-brand-surface px-4 py-3 text-xs font-bold text-brand-heading dark:border-sky-300/20"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading credit profile from Firestore...</span>
        </div>
      )}

      {casesError && !casesLoading && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
        >
          <span>Unable to load credit profile ({casesError}).</span>
          <button
            type="button"
            onClick={() => void refreshCases()}
            className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/40 bg-brand-surface px-3 py-1 text-xs font-extrabold text-status-danger"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <h1 className="text-2xl font-black text-brand-heading">{copy.heading}</h1>
        {profile?.score != null && (
          <div className="mt-5 flex justify-center">
            <ScoreGauge
              score={profile.score}
              label={getUiExtras(lang).notCibilScore}
              ariaLabel={getUiExtras(lang).result.readinessTitle}
              valuetextTemplate={getUiExtras(lang).scoreValuetext}
              size="md"
            />
          </div>
        )}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
            <p className="text-xs font-bold uppercase text-brand-ink-muted">
              {copy.categoryLabel}
            </p>
            <p className="mt-1 text-xl font-black text-brand-heading">{bureauLabel}</p>
          </div>
          <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
            <p className="text-xs font-bold uppercase text-brand-ink-muted">
              {copy.historyLabel}
            </p>
            <p className="mt-1 text-xl font-black text-brand-heading">
              {profile
                ? `${profile.monthsAnalyzed ?? 0} months (${profile.sourcesUsed.length} sources)`
                : "Pending Assessment"}
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-control border border-status-warning/30 bg-brand-saffron-light p-4">
          <p className="text-sm font-extrabold text-brand-heading">{copy.explanationTitle}</p>
          <p className="mt-1 text-sm text-brand-ink">
            {explanation?.explanation ?? copy.thinFileDesc}
          </p>
        </div>

        {!profile && (
          <div className="mt-5">
            <Link
              href="/dashboard/assessment"
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-sm font-extrabold text-white hover:bg-brand-blue-dark"
            >
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
              {copy.buildNowBtn}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {profile && (
        <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
          <h2 className="text-lg font-extrabold text-brand-heading">{copy.reasonsTitle}</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {profile.reasons.map((r) => (
              <div
                key={r.code}
                className="flex items-start gap-3 rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20"
              >
                {r.direction === "positive" ? (
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-status-success" />
                ) : (
                  <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" />
                )}
                <div>
                  <p className="text-xs font-extrabold uppercase text-brand-heading">
                    {r.code.replace(/_/g, " ")} ({Math.round(r.weight * 100)}%)
                  </p>
                  <p className="mt-1 text-sm text-brand-ink">{getReasonLabel(lang, r.code)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Credit Improvement Tracker */}
      <section className="space-y-4 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-brand-heading">Credit Improvement Tracker</h2>
          <span className="rounded-full bg-brand-cream px-3 py-1 text-xs font-extrabold text-brand-heading">
            {completedIds.length} Completed · {TRACKER_ACTIONS.length - completedIds.length} Remaining
          </span>
        </div>
        <div className="space-y-2.5">
          {TRACKER_ACTIONS.map((item) => {
            const done = completedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleTracker(item.id)}
                className={`flex min-h-touch w-full items-center gap-3 rounded-control border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                  done
                    ? "border-status-success/40 bg-status-success-bg/50 text-status-success line-through"
                    : "border-brand-blue/15 bg-brand-cream text-brand-ink hover:bg-brand-muted dark:border-sky-300/20"
                }`}
              >
                {done ? (
                  <CheckSquare className="h-5 w-5 shrink-0 text-status-success" />
                ) : (
                  <Square className="h-5 w-5 shrink-0 text-brand-heading" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink-muted">
          <ShieldAlert className="h-4 w-4 shrink-0 text-status-warning" />
          Educational checklist only — completing actions does not automatically alter any official bureau (CIBIL) score.
        </p>
      </section>
    </div>
  );
}
