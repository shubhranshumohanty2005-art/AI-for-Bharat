"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Volume2, X } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import { speak } from "@/lib/voice/speech";

interface LandingAssistantModalProps {
  lang: Lang;
  isSignedIn: boolean;
  ctaHref: string;
  ctaLabel: string;
  onClose: () => void;
}

const SAMPLE_ITEMS = [
  {
    q: "Why don't I have a CIBIL score?",
    a: "No past bank loan or credit card means bureaus have no file yet ('Thin File'). Regular UPI, business ledger, and on-time bills demonstrate readiness.",
  },
  {
    q: "What is a secured loan?",
    a: "A loan backed by a deposit or asset (e.g. small FD-backed loan), which helps first-time borrowers establish formal repayment history.",
  },
  {
    q: "Is Cash-Flow Readiness a real CIBIL score?",
    a: "No. It is an illustrative 0–100 score built from consented synthetic data only, and every lender referral is reviewed by a human officer.",
  },
] as const;

export function LandingAssistantModal({
  lang,
  isSignedIn,
  ctaHref,
  ctaLabel,
  onClose,
}: LandingAssistantModalProps) {
  const [previewPrompt, setPreviewPrompt] = useState<string>(SAMPLE_ITEMS[0].q);
  const [previewReply, setPreviewReply] = useState<string>(
    "If you have never taken a formal bank loan or credit card, credit bureaus have no repayment file for you ('New to Credit / Thin File'). You can build readiness safely using consented UPI, ledger, and utility bill patterns."
  );
  const dialogRef = useFocusTrap<HTMLDivElement>({
    active: true,
    onEscape: onClose,
  });

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="landing-assistant-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="w-full max-w-lg rounded-card bg-brand-surface p-6 shadow-2xl dark:border dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-brand-saffron-dark dark:text-amber-300" aria-hidden="true" />
            <h2
              id="landing-assistant-title"
              className="text-lg font-black text-brand-blue dark:text-sky-200"
            >
              Interactive AI Explainer Preview
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-control text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Close assistant"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-3 text-xs font-semibold text-brand-ink-muted dark:text-slate-300">
          Ask a quick question in plain language (preview mode — sign in for consent-driven cash-flow scoring).
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLE_ITEMS.map((item) => (
            <button
              key={item.q}
              type="button"
              onClick={() => {
                setPreviewPrompt(item.q);
                setPreviewReply(item.a);
              }}
              className="min-h-touch rounded-control border border-brand-blue/20 bg-brand-cream px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-brand-muted dark:border-slate-700 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700"
            >
              {item.q}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-control bg-brand-cream p-4 dark:bg-slate-800">
          <p className="text-xs font-extrabold text-brand-blue dark:text-sky-200">
            Q: {previewPrompt}
          </p>
          <p className="mt-2 text-sm text-brand-ink dark:text-slate-200">
            {previewReply}
          </p>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => speak(previewReply, { lang, rate: 1.0 })}
            className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/25 px-4 py-2 text-xs font-bold text-brand-blue dark:border-slate-700 dark:text-sky-200"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            Listen
          </button>
          <Link
            href={ctaHref}
            className="inline-flex min-h-touch items-center gap-1.5 rounded-control bg-brand-saffron px-5 py-2 text-xs font-extrabold text-brand-blue-dark"
          >
            {isSignedIn ? ctaLabel : "Start Full Assessment"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
