"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, RotateCcw, X, XCircle } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import { getUiExtras, t } from "@/lib/i18n/ui";

export function WithdrawConsentModal({
  lang,
  open,
  onConfirm,
  onCancel,
}: {
  lang: Lang;
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialogRef = useFocusTrap<HTMLDivElement>({
    active: open,
    onEscape: onCancel,
    initialFocus: "[data-autofocus]",
  });

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
      aria-describedby="withdraw-modal-description"
    >
      <div className="w-full max-w-md rounded-card border-2 border-status-danger bg-brand-surface p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-status-danger-bg text-status-danger">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="withdraw-modal-title"
              className="text-xl font-extrabold text-brand-heading"
            >
              {t(lang, "withdraw.title")}
            </h2>
            <p
              id="withdraw-modal-description"
              className="mt-2 text-base text-brand-ink-muted"
            >
              {t(lang, "withdraw.description")} {t(lang, "withdraw.warning")}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-touch min-w-touch flex-1 items-center justify-center gap-2 rounded-control bg-red-700 px-4 py-3 text-base font-bold text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-700"
          >
            <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t(lang, "withdraw.confirmBtn")}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            data-autofocus
            className="inline-flex min-h-touch min-w-touch flex-1 items-center justify-center gap-2 rounded-control border-2 border-brand-blue/30 bg-brand-surface px-4 py-3 text-base font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t(lang, "withdraw.cancelBtn")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function WithdrawnConfirmationCard({
  lang,
  onStartFresh,
}: {
  lang: Lang;
  onStartFresh: () => void;
}) {
  const ui = getUiExtras(lang);

  return (
    <section
      aria-live="polite"
      className="rounded-card border-2 border-status-success bg-brand-surface p-6 text-center shadow-sm"
    >
      <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-status-success-bg text-status-success">
        <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-2xl font-extrabold text-brand-heading">
        {t(lang, "withdraw.successTitle")}
      </h1>
      <p className="mt-2 text-base text-brand-ink-muted">
        {t(lang, "withdraw.successDesc")}
      </p>
      <button
        type="button"
        onClick={onStartFresh}
        className="mt-6 inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3 text-base font-bold text-white hover:bg-brand-blue-dark"
      >
        <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>{ui.withdraw.startFreshButton}</span>
      </button>
    </section>
  );
}
