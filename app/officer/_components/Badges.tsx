"use client";

import React, { memo, useEffect, useState } from "react";
import type { AiTier, CaseStatus, Lang } from "@/lib/contracts";
import {
  calculateSlaStatus,
  DEFAULT_CONFIDENCE_THRESHOLD,
} from "../_lib/utils";

const TERMINAL_SLA_STATUSES: ReadonlySet<CaseStatus> = new Set([
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
]);

type MinuteTickListener = (nowMs: number) => void;
const minuteTickListeners = new Set<MinuteTickListener>();
let sharedTickTimer: number | null = null;
let sharedVisibilityHandler: (() => void) | null = null;

function notifySharedTickListeners() {
  const now = Date.now();
  minuteTickListeners.forEach((listener) => listener(now));
}

function stopSharedTimer() {
  if (sharedTickTimer !== null && typeof window !== "undefined") {
    window.clearInterval(sharedTickTimer);
    sharedTickTimer = null;
  }
}

function startSharedTimer() {
  if (sharedTickTimer !== null || typeof window === "undefined") return;
  if (typeof document !== "undefined" && document.hidden) return;
  sharedTickTimer = window.setInterval(notifySharedTickListeners, 30_000);
}

export function subscribeSharedMinuteTick(listener: MinuteTickListener): () => void {
  minuteTickListeners.add(listener);
  if (typeof document !== "undefined" && !sharedVisibilityHandler) {
    sharedVisibilityHandler = () => {
      if (document.hidden) {
        stopSharedTimer();
      } else if (minuteTickListeners.size > 0) {
        notifySharedTickListeners();
        startSharedTimer();
      }
    };
    document.addEventListener("visibilitychange", sharedVisibilityHandler);
  }
  startSharedTimer();

  return () => {
    minuteTickListeners.delete(listener);
    if (minuteTickListeners.size === 0) {
      stopSharedTimer();
      if (typeof document !== "undefined" && sharedVisibilityHandler) {
        document.removeEventListener("visibilitychange", sharedVisibilityHandler);
        sharedVisibilityHandler = null;
      }
    }
  };
}

const STATUS_STYLES: Record<CaseStatus, string> = {
  SUBMITTED: "bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600",
  CONSENT_RECORDED: "bg-status-info-bg text-status-info border-blue-300 dark:border-sky-400/40",
  PROFILE_BUILT: "bg-status-info-bg text-status-info border-blue-300 dark:border-sky-400/40",
  EXPLAINED: "bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-700",
  NEEDS_OFFICER: "bg-brand-saffron-light text-status-warning border-amber-400 dark:border-amber-500/50",
  APPROVED: "bg-status-success-bg text-status-success border-green-400 dark:border-emerald-500/50",
  REJECTED: "bg-status-danger-bg text-status-danger border-red-300 dark:border-red-500/50",
  INFO_REQUESTED: "bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-600",
  WITHDRAWN: "bg-rose-100 text-rose-900 border-rose-400 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-600",
};

export const StatusPill = memo(function StatusPill({ status }: { status: CaseStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold tracking-tight ${STATUS_STYLES[status]}`}
      aria-label={`Case status: ${status}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
});

const TIER_STYLES: Record<AiTier | "none", string> = {
  groq: "bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-700",
  nvidia: "bg-sky-50 text-sky-900 border-sky-300 dark:bg-sky-950 dark:text-sky-200 dark:border-sky-700",
  template: "bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600",
  none: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export const AiTierBadge = memo(function AiTierBadge({ tier }: { tier?: AiTier | "none" }) {
  const value = tier ?? "none";
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm font-medium ${TIER_STYLES[value]}`}
      aria-label={`AI tier: ${value}`}
    >
      AI: {value}
    </span>
  );
});

export const ConfidenceBadge = memo(function ConfidenceBadge({
  confidence,
  threshold = DEFAULT_CONFIDENCE_THRESHOLD,
}: {
  confidence?: number | null;
  threshold?: number;
}) {
  if (confidence === null || confidence === undefined) {
    return (
      <span
        className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        aria-label="Confidence not available"
      >
        Conf: N/A
      </span>
    );
  }
  const pct = Math.round(confidence * 100);
  const low = confidence < threshold;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm font-semibold ${
        low
          ? "border-red-300 bg-status-danger-bg text-status-danger dark:border-red-500/50"
          : "border-green-300 bg-status-success-bg text-status-success dark:border-emerald-500/50"
      }`}
      aria-label={`AI confidence ${pct}%${low ? " (below threshold)" : ""}`}
    >
      Conf: {pct}%
    </span>
  );
});

export const LangBadge = memo(function LangBadge({ lang }: { lang: Lang }) {
  const labels: Record<Lang, string> = {
    en: "EN",
    hi: "HI · हिन्दी",
    or: "OR · ଓଡ଼ିଆ",
  };
  return (
    <span
      className="inline-flex items-center rounded-md border border-brand-blue/25 bg-brand-blue/5 px-2.5 py-0.5 text-sm font-semibold text-brand-heading dark:border-sky-300/30 dark:bg-sky-400/10"
      aria-label={`Language: ${labels[lang]}`}
    >
      {labels[lang]}
    </span>
  );
});

export const AssistedBadge = memo(function AssistedBadge({
  assistedMode,
  helperId,
}: {
  assistedMode: boolean;
  helperId?: string | null;
}) {
  if (!assistedMode) return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-brand-saffron-light px-2.5 py-0.5 text-sm font-semibold text-brand-ink dark:border-amber-500/50"
      aria-label={`Assisted mode${helperId ? ` by helper ${helperId}` : ""}`}
    >
      Assisted{helperId ? ` · ${helperId}` : ""}
    </span>
  );
});

export const LiveSlaBadge = memo(function LiveSlaBadge({
  slaDueAt,
  slaBreached,
  status,
}: {
  slaDueAt: string;
  slaBreached: boolean;
  status: CaseStatus;
}) {
  const isTerminal = slaBreached || TERMINAL_SLA_STATUSES.has(status);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (isTerminal) return;
    return subscribeSharedMinuteTick(setNowMs);
  }, [isTerminal]);

  const sla = calculateSlaStatus(slaDueAt, nowMs, slaBreached, status);

  const tone =
    sla.urgency === "overdue"
      ? "border-red-400 bg-status-danger-bg text-status-danger font-bold dark:border-red-500/50"
      : sla.urgency === "warning"
      ? "border-amber-400 bg-brand-saffron-light text-status-warning font-semibold dark:border-amber-500/50"
      : "border-slate-300 bg-slate-100 text-brand-ink font-medium dark:border-slate-600 dark:bg-slate-800";

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm ${tone}`}
      aria-label={`SLA status: ${sla.label}`}
    >
      {sla.label}
    </span>
  );
});
