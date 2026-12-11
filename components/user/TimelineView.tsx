"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  MessageSquareText,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { CaseStatus, CaseSummary, Lang } from "@/lib/contracts";
import { getStatusLabel, getUiExtras } from "@/lib/i18n/ui";

interface TimelineStage {
  key: string;
  label: string;
  statuses: CaseStatus[];
  Icon: React.ElementType;
}

export function TimelineView({
  lang,
  caseSummary,
  showBackToJourney = false,
  onStartFresh,
}: {
  lang: Lang;
  caseSummary: CaseSummary | null;
  showBackToJourney?: boolean;
  onStartFresh?: () => void;
}) {
  const ui = getUiExtras(lang);

  if (!caseSummary) {
    return (
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 text-center shadow-sm dark:border-sky-300/20">
        <Clock
          className="mx-auto h-12 w-12 text-brand-heading"
          aria-hidden="true"
        />
        <h1 className="mt-3 text-2xl font-extrabold text-brand-heading">
          {ui.timeline.emptyTitle}
        </h1>
        <p className="mt-2 text-base text-brand-ink-muted">
          {ui.timeline.emptyBody}
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3 text-base font-extrabold text-white hover:bg-brand-blue-dark"
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{ui.timeline.startJourney}</span>
        </Link>
      </section>
    );
  }

  const decisionLabel =
    caseSummary.status === "APPROVED" ||
    caseSummary.status === "REJECTED" ||
    caseSummary.status === "INFO_REQUESTED" ||
    caseSummary.status === "WITHDRAWN"
      ? getStatusLabel(lang, caseSummary.status)
      : ui.timeline.stageLabels.decision;

  const stages: TimelineStage[] = [
    {
      key: "SUBMITTED",
      label: ui.timeline.stageLabels.submitted,
      statuses: ["SUBMITTED"],
      Icon: Clock,
    },
    {
      key: "CONSENT_RECORDED",
      label: ui.timeline.stageLabels.consentRecorded,
      statuses: ["CONSENT_RECORDED"],
      Icon: ShieldCheck,
    },
    {
      key: "PROFILE_BUILT",
      label: ui.timeline.stageLabels.profileBuilt,
      statuses: ["PROFILE_BUILT"],
      Icon: FileCheck2,
    },
    {
      key: "EXPLAINED",
      label: ui.timeline.stageLabels.explained,
      statuses: ["EXPLAINED"],
      Icon: MessageSquareText,
    },
    {
      key: "NEEDS_OFFICER",
      label: ui.timeline.stageLabels.sentToOfficer,
      statuses: ["NEEDS_OFFICER"],
      Icon: Send,
    },
    {
      key: "DECISION",
      label: decisionLabel,
      statuses: ["APPROVED", "REJECTED", "INFO_REQUESTED", "WITHDRAWN"],
      Icon:
        caseSummary.status === "REJECTED" || caseSummary.status === "WITHDRAWN"
          ? XCircle
          : caseSummary.status === "INFO_REQUESTED"
            ? AlertCircle
            : CheckCircle2,
    },
  ];

  const reachedMap = new Map<CaseStatus, string>();
  for (const entry of caseSummary.timeline) {
    reachedMap.set(entry.status, entry.at);
  }

  return (
    <div className="space-y-5">
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-heading">
              {ui.timeline.title}
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted">
              {ui.timeline.subtitle}
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-cream px-3 py-1.5 text-sm font-extrabold text-brand-heading dark:border-sky-300/25">
            <span>{getStatusLabel(lang, caseSummary.status)}</span>
          </span>
        </div>

        {caseSummary.referral && (
          <div className="mt-4 rounded-control border border-brand-blue/15 bg-brand-cream p-3.5 text-sm dark:border-sky-300/20">
            <p className="font-bold text-brand-heading">
              {caseSummary.referral.lenderRef}
            </p>
            {caseSummary.referral.externalRef && (
              <p className="text-brand-ink-muted">
                Ref: {caseSummary.referral.externalRef}
              </p>
            )}
          </div>
        )}

        {/* Visual Step Timeline */}
        <ol className="mt-5 space-y-3" aria-label={ui.timeline.title}>
          {stages.map((stage, idx) => {
            const matchedStatus = stage.statuses.find((s) => reachedMap.has(s));
            const reachedAt = matchedStatus
              ? reachedMap.get(matchedStatus)
              : undefined;
            const isCurrent =
              stage.statuses.includes(caseSummary.status) ||
              (stage.key === "NEEDS_OFFICER" &&
                caseSummary.status === "NEEDS_OFFICER");
            const isDone = Boolean(reachedAt);
            const Icon = stage.Icon;

            return (
              <li
                key={stage.key}
                className={`flex items-start gap-3 rounded-control border-2 p-3.5 ${
                  isCurrent
                    ? "border-brand-blue bg-brand-blue/10 dark:border-sky-400 dark:bg-sky-400/10"
                    : isDone
                      ? "border-status-success/40 bg-status-success-bg/40"
                      : "border-brand-blue/10 bg-brand-cream/60 opacity-75 dark:border-sky-300/15"
                }`}
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isCurrent
                      ? "bg-brand-blue text-white"
                      : isDone
                        ? "bg-emerald-700 text-white dark:bg-emerald-600"
                        : "bg-brand-muted text-brand-ink-muted"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex-1">
                  <p className="text-base font-extrabold text-brand-heading">
                    {idx + 1}. {stage.label}
                  </p>
                  {reachedAt && (
                    <p className="text-xs font-medium text-brand-ink-muted">
                      {new Date(reachedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {/* Officer Written Reason when decided */}
        {caseSummary.referral?.reason && (
          <div
            role="region"
            aria-label={ui.timeline.officerReasonTitle}
            className="mt-5 rounded-control border-2 border-status-info/30 bg-status-info-bg p-4"
          >
            <h2 className="text-base font-extrabold text-brand-heading">
              {ui.timeline.officerReasonTitle}
            </h2>
            <p className="mt-1.5 text-base font-medium text-brand-ink">
              {caseSummary.referral.reason}
            </p>
            <div className="mt-2 flex flex-wrap gap-4 text-xs font-bold text-brand-ink-muted">
              {caseSummary.referral.officerId && (
                <span>
                  {ui.timeline.officerIdLabel}: {caseSummary.referral.officerId}
                </span>
              )}
              {caseSummary.referral.decidedAt && (
                <span>
                  {ui.timeline.decidedAtLabel}:{" "}
                  {new Date(caseSummary.referral.decidedAt).toLocaleString()}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        {showBackToJourney && (
          <Link
            href="/"
            className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control border-2 border-brand-blue bg-brand-surface px-5 py-3 text-base font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/35"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ui.navBackToJourney}</span>
          </Link>
        )}
        {onStartFresh && (
          <button
            type="button"
            onClick={onStartFresh}
            className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-base font-extrabold text-white hover:bg-brand-blue-dark"
          >
            <span>{ui.withdraw.startFreshButton}</span>
          </button>
        )}
      </div>
    </div>
  );
}
