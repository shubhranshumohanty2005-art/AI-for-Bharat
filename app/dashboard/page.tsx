"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { getBandLabel, getStatusLabel, getUiExtras } from "@/lib/i18n/ui";
import { ScoreGauge } from "@/components/ui/ScoreGauge";
import { usePersonaStats } from "@/lib/hooks/useDashboardData";
import { useBorrower } from "@/components/dashboard/BorrowerContext";

interface MonthlyStatRow {
  month: string;
  inflow: number;
  outflow: number;
  netSavings: number;
  counterpartyCount: number;
}

export default function DashboardOverviewPage() {
  const { lang, session, activeConsent, activeCase, profile, casesLoading } = useBorrower();
  const copy = getRedesignCopy(lang);
  const ov = copy.dashboard.overview;

  const {
    stats,
    isLoading: statsLoading,
    error: statsFetchError,
    mutate: mutateStats,
  } = usePersonaStats(session?.personaRef);
  const statsError = statsFetchError ? statsFetchError.message : null;
  const loadStats = () => mutateStats();
  const [selectedMonth, setSelectedMonth] = useState<MonthlyStatRow | null>(null);
  const [selectedChartTitle, setSelectedChartTitle] = useState<string>("");

  useEffect(() => {
    if (stats?.monthlySeries?.length && !selectedMonth) {
      setSelectedMonth(stats.monthlySeries[stats.monthlySeries.length - 1] ?? null);
    }
  }, [stats, selectedMonth]);

  const creditProfileLabel = profile?.bureauScenario
    ? profile.bureauScenario.replace("_", " ")
    : "No History / Thin File";

  const readinessLabel =
    profile && profile.score !== null && profile.band
      ? `${profile.score}/100 (${getBandLabel(lang, profile.band)})`
      : profile && !profile.dataSufficient
        ? "Insufficient Data"
        : ov.pending;

  const profileStatusLabel = profile ? ov.completed : ov.pending;
  const referralStatusLabel = activeCase?.referral
    ? getStatusLabel(lang, activeCase.referral.status)
    : activeCase
      ? getStatusLabel(lang, activeCase.status)
      : ov.notSubmitted;

  const series = stats?.monthlySeries ?? [];
  const maxVal = Math.max(1, ...series.map((m) => Math.max(m.inflow, m.outflow)));
  const billPct =
    stats && stats.billPayments.totalBills > 0
      ? Math.round((stats.billPayments.onTimeBills / stats.billPayments.totalBills) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {casesLoading && (
        <div
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-brand-blue/15 bg-brand-surface px-4 py-3 text-xs font-bold text-brand-heading dark:border-sky-300/20"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Syncing your latest cases and cash-flow profile...</span>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
          <p className="text-xs font-extrabold uppercase tracking-wide text-brand-ink-muted">
            {ov.cards.creditProfile}
          </p>
          <p className="mt-2 text-xl font-black text-brand-heading">{creditProfileLabel}</p>
          <p className="mt-1 text-xs text-brand-ink-muted">Bureau &amp; history snapshot</p>
        </div>

        <div className="rounded-card border-2 border-brand-saffron bg-brand-surface p-5 shadow-sm">
          <p className="text-xs font-extrabold uppercase tracking-wide text-status-warning">
            {ov.cards.cashflowReadiness}
          </p>
          {profile?.score !== null && profile?.score !== undefined ? (
            <ScoreGauge
              score={profile.score}
              label={getUiExtras(lang).notCibilScore}
              ariaLabel={ov.cards.cashflowReadiness}
              valuetextTemplate={getUiExtras(lang).scoreValuetext}
              size="sm"
              className="mt-2"
            />
          ) : (
            <>
              <p className="mt-2 text-xl font-black text-brand-heading">{readinessLabel}</p>
              <p className="mt-1 text-[11px] font-bold text-status-warning">
                Illustrative · NOT a real CIBIL score
              </p>
            </>
          )}
        </div>

        <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
          <p className="text-xs font-extrabold uppercase tracking-wide text-brand-ink-muted">
            {ov.cards.profileStatus}
          </p>
          <p className="mt-2 flex items-center gap-2 text-xl font-black text-brand-heading">
            <CheckCircle2
              className={`h-5 w-5 ${profile ? "text-status-success" : "text-status-warning"}`}
              aria-hidden="true"
            />
            {profileStatusLabel}
          </p>
          <p className="mt-1 text-xs text-brand-ink-muted">
            Consent: {activeConsent ? "ACTIVE" : "Not granted yet"}
          </p>
        </div>

        <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
          <p className="text-xs font-extrabold uppercase tracking-wide text-brand-ink-muted">
            {ov.cards.referralStatus}
          </p>
          <p className="mt-2 text-xl font-black text-brand-heading">{referralStatusLabel}</p>
          <p className="mt-1 text-xs text-brand-ink-muted">Human officer review required</p>
        </div>
      </div>

      {/* Interactive Charts (4 Persona Cash-Flow Visualizations) */}
      {statsLoading && !stats && (
        <div aria-busy="true" className="h-64 animate-pulse rounded-card border border-brand-blue/15 bg-brand-surface p-6" />
      )}
      {!statsLoading && statsError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-danger bg-status-danger-bg px-5 py-4 text-sm font-bold text-status-danger"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Unable to load cash-flow trends ({statsError}).</span>
          </div>
          <button
            type="button"
            onClick={() => void loadStats()}
            className="inline-flex items-center gap-1.5 rounded-control border border-status-danger/40 bg-brand-surface px-3 py-1.5 text-xs font-extrabold text-status-danger hover:bg-brand-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}
      {!statsLoading && !statsError && !stats && (
        <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 text-center text-sm text-brand-ink-muted">
          No cash-flow trend data available yet for this persona.
        </div>
      )}
      {stats && (
        <section className="space-y-4 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-heading">
              <BarChart3 className="h-5 w-5 text-status-warning" />
              Interactive Cash-Flow Trends ({stats.occupation} · Synthetic)
            </h2>
            <span className="text-xs font-semibold text-brand-ink-muted">
              Click any bar to inspect monthly figures
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* 1. Monthly Income Trend */}
            <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
              <p className="text-xs font-extrabold uppercase text-brand-heading">1. Monthly Income Trend</p>
              <div className="mt-3 flex h-28 items-end gap-1.5">
                {series.map((m) => (
                  <button
                    key={`in-${m.month}`}
                    type="button"
                    onClick={() => {
                      setSelectedMonth(m);
                      setSelectedChartTitle("Monthly Income Trend");
                    }}
                    title={`${m.month}: ₹${m.inflow}`}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div
                      className="w-full rounded-t bg-brand-blue transition-colors group-hover:bg-brand-saffron dark:bg-sky-400"
                      style={{ height: `${Math.max(10, Math.round((m.inflow / maxVal) * 100))}%` }}
                    />
                    <span className="text-[10px] font-bold text-brand-ink-muted">
                      {m.month.slice(5)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Monthly Expenditure Trend */}
            <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
              <p className="text-xs font-extrabold uppercase text-brand-heading">2. Monthly Expenditure Trend</p>
              <div className="mt-3 flex h-28 items-end gap-1.5">
                {series.map((m) => (
                  <button
                    key={`out-${m.month}`}
                    type="button"
                    onClick={() => {
                      setSelectedMonth(m);
                      setSelectedChartTitle("Monthly Expenditure Trend");
                    }}
                    title={`${m.month}: ₹${m.outflow}`}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div
                      className="w-full rounded-t bg-brand-saffron transition-colors group-hover:bg-brand-blue dark:group-hover:bg-sky-400"
                      style={{ height: `${Math.max(10, Math.round((m.outflow / maxVal) * 100))}%` }}
                    />
                    <span className="text-[10px] font-bold text-brand-ink-muted">
                      {m.month.slice(5)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Savings Consistency */}
            <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
              <p className="text-xs font-extrabold uppercase text-brand-heading">3. Savings Consistency (Net Monthly)</p>
              <div className="mt-3 flex h-24 items-end gap-1.5">
                {series.map((m) => {
                  const pos = m.netSavings >= 0;
                  return (
                    <button
                      key={`sav-${m.month}`}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(m);
                        setSelectedChartTitle("Savings Consistency");
                      }}
                      title={`${m.month}: Net ₹${m.netSavings}`}
                      className="flex flex-1 flex-col items-center justify-end gap-1 h-full"
                    >
                      <div
                        className={`w-full rounded-t ${pos ? "bg-status-success" : "bg-status-danger"}`}
                        style={{
                          height: `${Math.max(12, Math.min(100, Math.round((Math.abs(m.netSavings) / maxVal) * 180)))}%`,
                        }}
                      />
                      <span className="text-[10px] font-bold text-brand-ink-muted">
                        {m.month.slice(5)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Bill Payment Consistency */}
            <div
              onClick={() => setSelectedChartTitle("Bill Payment Consistency")}
              className="cursor-pointer rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20"
            >
              <p className="text-xs font-extrabold uppercase text-brand-heading">4. Bill Payment Consistency</p>
              <p className="mt-3 text-3xl font-black text-brand-heading">{billPct}%</p>
              <p className="text-xs font-semibold text-brand-ink-muted">
                {stats.billPayments.onTimeBills} of {stats.billPayments.totalBills} bills paid on time
              </p>
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-brand-surface">
                <div className="h-full rounded-full bg-status-success" style={{ width: `${billPct}%` }} />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-brand-heading">
                Categories: {stats.billPayments.categories.join(", ")}
              </p>
            </div>
          </div>

          {selectedMonth && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-brand-blue/20 bg-brand-surface px-4 py-3 text-xs dark:border-sky-300/25">
              <span className="font-extrabold text-brand-heading">
                {selectedChartTitle || "Selected Month"} ({selectedMonth.month}):
              </span>
              <span>Inflow: <strong>₹{selectedMonth.inflow.toLocaleString("en-IN")}</strong></span>
              <span>Outflow: <strong>₹{selectedMonth.outflow.toLocaleString("en-IN")}</strong></span>
              <span>
                Net Savings:{" "}
                <strong className={selectedMonth.netSavings >= 0 ? "text-status-success" : "text-status-danger"}>
                  ₹{selectedMonth.netSavings.toLocaleString("en-IN")}
                </strong>
              </span>
              <span>Counterparties: <strong>{selectedMonth.counterpartyCount}</strong></span>
            </div>
          )}
        </section>
      )}

      {/* Important Non-CIBIL Reminder */}
      <div className="flex items-start gap-3 rounded-card border border-status-warning/40 bg-brand-saffron-light p-4 text-sm font-semibold text-brand-ink">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" aria-hidden="true" />
        <span>{ov.notCibilWarning}</span>
      </div>

      {/* Quick Actions */}
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <h1 className="text-lg font-extrabold text-brand-heading">{ov.quickActionsTitle}</h1>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/dashboard/consent"
            className="flex min-h-touch items-center justify-between rounded-control border-2 border-brand-blue/20 bg-brand-cream px-4 py-3 text-sm font-extrabold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
          >
            <span className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-status-warning" />
              {ov.ctaConsent}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/dashboard/assessment"
            className="flex min-h-touch items-center justify-between rounded-control bg-brand-blue px-4 py-3 text-sm font-extrabold text-white hover:bg-brand-blue-dark"
          >
            <span className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-brand-saffron" />
              {ov.ctaAssessment}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/dashboard/ai-explainer"
            className="flex min-h-touch items-center justify-between rounded-control bg-brand-saffron px-4 py-3 text-sm font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              {ov.ctaExplainer}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/dashboard/applications"
            className="flex min-h-touch items-center justify-between rounded-control border-2 border-brand-blue/20 bg-brand-surface px-4 py-3 text-sm font-extrabold text-brand-heading hover:bg-brand-cream dark:border-sky-300/25"
          >
            <span className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-brand-heading" />
              {ov.ctaReferral}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {activeCase?.needsHuman && (
        <div className="flex items-start gap-3 rounded-card border border-status-info/40 bg-status-info-bg p-4 text-sm font-bold text-status-info">
          <UserCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            Human Review Flagged: {activeCase.escalationReason ?? "Routed for human officer verification."}
          </span>
        </div>
      )}
    </div>
  );
}
