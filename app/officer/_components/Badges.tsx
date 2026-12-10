"use client";

import React, { useEffect, useState } from "react";
import type { AiTier, CaseStatus, Lang } from "@/lib/contracts";
import {
  calculateSlaStatus,
  DEFAULT_CONFIDENCE_THRESHOLD,
} from "../_lib/utils";

const STATUS_STYLES: Record<CaseStatus, string> = {
  SUBMITTED: "bg-slate-100 text-slate-800 border-slate-300",
  CONSENT_RECORDED: "bg-status-info-bg text-status-info border-blue-300",
  PROFILE_BUILT: "bg-status-info-bg text-status-info border-blue-300",
  EXPLAINED: "bg-indigo-100 text-indigo-800 border-indigo-300",
  NEEDS_OFFICER: "bg-brand-saffron-light text-status-warning border-amber-400",
  APPROVED: "bg-status-success-bg text-status-success border-green-400",
  REJECTED: "bg-status-danger-bg text-status-danger border-red-300",
  INFO_REQUESTED: "bg-amber-100 text-amber-900 border-amber-400",
  WITHDRAWN: "bg-rose-100 text-rose-900 border-rose-400",
};

export function StatusPill({ status }: { status: CaseStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold tracking-tight ${STATUS_STYLES[status]}`}
      aria-label={`Case status: ${status}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

const TIER_STYLES: Record<AiTier | "none", string> = {
  groq: "bg-emerald-50 text-emerald-900 border-emerald-300",
  nvidia: "bg-sky-50 text-sky-900 border-sky-300",
  template: "bg-slate-100 text-slate-800 border-slate-300",
  none: "bg-slate-100 text-slate-600 border-slate-200",
};

export function AiTierBadge({ tier }: { tier?: AiTier | "none" }) {
  const value = tier ?? "none";
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm font-medium ${TIER_STYLES[value]}`}
      aria-label={`AI tier: ${value}`}
    >
      AI: {value}
    </span>
  );
}

export function ConfidenceBadge({
  confidence,
  threshold = DEFAULT_CONFIDENCE_THRESHOLD,
}: {
  confidence?: number | null;
  threshold?: number;
}) {
  if (confidence === null || confidence === undefined) {
    return (
      <span
        className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-700"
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
          ? "border-red-300 bg-status-danger-bg text-status-danger"
          : "border-green-300 bg-status-success-bg text-status-success"
      }`}
      aria-label={`AI confidence ${pct}%${low ? " (below threshold)" : ""}`}
    >
      Conf: {pct}%
    </span>
  );
}

export function LangBadge({ lang }: { lang: Lang }) {
  const labels: Record<Lang, string> = {
    en: "EN",
    hi: "HI · हिन्दी",
    or: "OR · ଓଡ଼ିଆ",
  };
  return (
    <span
      className="inline-flex items-center rounded-md border border-brand-blue/25 bg-brand-blue/5 px-2.5 py-0.5 text-sm font-semibold text-brand-blue"
      aria-label={`Language: ${labels[lang]}`}
    >
      {labels[lang]}
    </span>
  );
}

export function AssistedBadge({
  assistedMode,
  helperId,
}: {
  assistedMode: boolean;
  helperId?: string | null;
}) {
  if (!assistedMode) return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-brand-saffron-light px-2.5 py-0.5 text-sm font-semibold text-brand-blue-dark"
      aria-label={`Assisted mode${helperId ? ` by helper ${helperId}` : ""}`}
    >
      Assisted{helperId ? ` · ${helperId}` : ""}
    </span>
  );
}

export function LiveSlaBadge({
  slaDueAt,
  slaBreached,
  status,
}: {
  slaDueAt: string;
  slaBreached: boolean;
  status: CaseStatus;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const sla = calculateSlaStatus(slaDueAt, nowMs, slaBreached, status);

  const tone =
    sla.urgency === "overdue"
      ? "border-red-400 bg-status-danger-bg text-status-danger font-bold"
      : sla.urgency === "warning"
      ? "border-amber-400 bg-brand-saffron-light text-status-warning font-semibold"
      : "border-slate-300 bg-slate-100 text-brand-ink font-medium";

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm ${tone}`}
      aria-label={`SLA status: ${sla.label}`}
    >
      {sla.label}
    </span>
  );
}
