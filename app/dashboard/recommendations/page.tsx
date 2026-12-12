"use client";

import React, { useEffect, useState } from "react";
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Square,
} from "lucide-react";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useBorrower } from "@/components/dashboard/BorrowerContext";

const PLAN_STAGES = [
  {
    stage: "Days 1–30",
    tasks: [
      { id: "d1-track", label: "Track daily income and business expenses in a ledger or UPI" },
      { id: "d1-save", label: "Maintain a weekly net savings record" },
      { id: "d1-basics", label: "Learn credit basics (thin file, utilisation, secured loans)" },
    ],
  },
  {
    stage: "Days 31–60",
    tasks: [
      { id: "d31-bills", label: "Pay electricity, gas & phone bills before due date" },
      { id: "d31-spend", label: "Reduce unnecessary cash outflow spikes" },
      { id: "d31-review", label: "Review monthly inflow/outflow ratio in CreditSetu" },
    ],
  },
  {
    stage: "Days 61–90",
    tasks: [
      { id: "d61-progress", label: "Recompute Cash-Flow Readiness assessment" },
      { id: "d61-builder", label: "Explore FD-backed / secured starter credit options" },
      { id: "d61-schemes", label: "Check PM SVANidhi / Mudra / SHG eligibility with an officer" },
    ],
  },
] as const;

export default function RecommendationsPage() {
  const { lang, session, explanation, casesLoading, casesError, refreshCases } =
    useBorrower();
  const copy = getRedesignCopy(lang).dashboard.recommendations;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [doneTasks, setDoneTasks] = useState<string[]>([]);

  const storageKey = session ? `creditsetu_plan90_${session.userId}` : null;

  useEffect(() => {
    if (typeof window === "undefined" || !storageKey) return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) setDoneTasks(JSON.parse(raw) as string[]);
    } catch {
      // ignore
    }
  }, [storageKey]);

  function toggleTask(id: string) {
    setDoneTasks((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (typeof window !== "undefined" && storageKey) {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      }
      return next;
    });
  }

  const totalTasks = PLAN_STAGES.reduce((acc, s) => acc + s.tasks.length, 0);
  const progressPct = Math.round((doneTasks.length / totalTasks) * 100);

  const items = explanation?.next_steps?.length
    ? explanation.next_steps.map((s) => ({
        id: s.id,
        title: s.title,
        why: s.why,
        effort: s.effort,
        action: "Follow this 90-day step before applying for formal credit.",
      }))
    : copy.staticTips;

  return (
    <div className="space-y-6">
      {casesLoading && (
        <div
          aria-busy="true"
          className="flex items-center gap-2 rounded-card border border-brand-blue/15 bg-brand-surface px-4 py-3 text-xs font-bold text-brand-heading dark:border-sky-300/20"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading personalized recommendations...</span>
        </div>
      )}

      {casesError && !casesLoading && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-status-danger bg-status-danger-bg px-4 py-3 text-sm font-bold text-status-danger"
        >
          <span>Unable to sync recommendations ({casesError}).</span>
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
        <p className="mt-1 text-sm text-brand-ink-muted">{copy.subtitle}</p>
        <div className="mt-3 flex items-center gap-2 rounded-control bg-brand-saffron-light px-3.5 py-2 text-xs font-bold text-brand-ink">
          <ShieldAlert className="h-4 w-4 shrink-0 text-status-warning" />
          <span>{copy.noGuaranteeNote}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {items.map((rec) => {
          const open = expandedId === rec.id;
          return (
            <article
              key={rec.id}
              className="flex flex-col justify-between rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-brand-heading">
                    <Lightbulb className="h-5 w-5 shrink-0 text-status-warning" />
                    {rec.title}
                  </h2>
                  <span className="rounded bg-brand-cream px-2.5 py-0.5 text-xs font-extrabold uppercase text-brand-heading">
                    {rec.effort}
                  </span>
                </div>
                <p className="mt-2 text-sm text-brand-ink">
                  <strong className="text-brand-heading">{copy.whyMatters}: </strong>
                  {rec.why}
                </p>
                {open && (
                  <p className="mt-3 rounded-control bg-brand-cream p-3 text-xs font-semibold text-brand-ink">
                    <strong>{copy.actionLabel}: </strong>
                    {rec.action}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setExpandedId(open ? null : rec.id)}
                className="mt-4 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-xs font-extrabold text-brand-heading hover:bg-brand-cream dark:border-sky-300/25"
              >
                {copy.learnMore}
                {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </article>
          );
        })}
      </div>

      {/* 5.2 90-Day Financial Improvement Plan */}
      <section className="space-y-5 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-brand-heading">90-Day Financial Improvement Plan</h2>
            <p className="text-xs text-brand-ink-muted">
              Educational action plan — mark steps complete as you practice them (does not guarantee bureau score changes).
            </p>
          </div>
          <span className="rounded-full bg-brand-blue px-3.5 py-1 text-xs font-extrabold text-white">
            {doneTasks.length}/{totalTasks} Completed ({progressPct}%)
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-brand-muted">
          <div className="h-full rounded-full bg-status-success transition-[width]" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {PLAN_STAGES.map((stage) => (
            <div key={stage.stage} className="space-y-2.5 rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
              <h3 className="text-sm font-black uppercase text-brand-heading">{stage.stage}</h3>
              {stage.tasks.map((task) => {
                const done = doneTasks.includes(task.id);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left text-xs font-semibold transition-colors ${
                      done
                        ? "border-status-success/40 bg-status-success-bg/60 text-status-success line-through"
                        : "border-brand-blue/10 bg-brand-surface text-brand-ink dark:border-sky-300/20"
                    }`}
                  >
                    {done ? <CheckSquare className="h-4 w-4 shrink-0" /> : <Square className="h-4 w-4 shrink-0 text-brand-heading" />}
                    <span>{task.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
