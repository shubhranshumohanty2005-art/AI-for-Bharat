"use client";

import React from "react";
import { Check, FileCheck2, Mic, Send } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { getUiExtras, t } from "@/lib/i18n/ui";

export type GuidedStep = 1 | 2 | 3;

export function StepProgress({
  lang,
  currentStep,
}: {
  lang: Lang;
  currentStep: GuidedStep;
}) {
  const ui = getUiExtras(lang);

  const items: { step: GuidedStep; label: string; Icon: React.ElementType }[] = [
    { step: 1, label: t(lang, "nav.step1"), Icon: Mic },
    { step: 2, label: t(lang, "nav.step2"), Icon: FileCheck2 },
    { step: 3, label: t(lang, "nav.step3"), Icon: Send },
  ];

  return (
    <nav aria-label="Guided 3-step progress" className="mb-6">
      <ol className="grid grid-cols-3 gap-2 sm:gap-3">
        {items.map(({ step, label, Icon }) => {
          const isCurrent = step === currentStep;
          const isDone = step < currentStep;

          return (
            <li
              key={step}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex min-h-touch items-center justify-center gap-2 rounded-control border-2 px-3 py-2.5 text-sm font-bold sm:text-base ${
                isCurrent
                  ? "border-brand-blue bg-brand-blue text-white shadow-sm"
                  : isDone
                    ? "border-status-success bg-status-success-bg text-status-success"
                    : "border-brand-blue/20 bg-brand-surface text-brand-ink-muted dark:border-sky-300/20"
              }`}
            >
              {isDone ? (
                <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span>
                <span className="sr-only">
                  {ui.stepLabel} {step}:{" "}
                </span>
                {step}. {label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
