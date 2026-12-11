"use client";

import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { getUiExtras, t } from "@/lib/i18n/ui";

export function JourneySkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20"
    >
      <p className="text-base font-bold text-brand-heading">{label}</p>
      <div className="h-6 w-2/3 rounded-control bg-brand-muted motion-safe:animate-pulse" />
      <div className="h-24 w-full rounded-control bg-brand-muted motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-14 rounded-control bg-brand-muted motion-safe:animate-pulse" />
        <div className="h-14 rounded-control bg-brand-muted motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

export function FriendlyErrorBanner({
  lang,
  message,
  onRetry,
}: {
  lang: Lang;
  message?: string | null;
  onRetry?: () => void;
}) {
  const ui = getUiExtras(lang);

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-card border-2 border-status-danger bg-status-danger-bg p-4 text-status-danger sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
        <div>
          <h3 className="text-base font-extrabold">{ui.errors.genericTitle}</h3>
          <p className="text-sm font-medium">
            {message ?? t(lang, "errors.generic")}
          </p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center gap-2 rounded-control border border-status-danger bg-brand-surface px-4 py-2 text-sm font-bold text-status-danger hover:bg-red-700 hover:text-white dark:hover:bg-red-600"
        >
          <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{ui.errors.retryButton}</span>
        </button>
      )}
    </div>
  );
}
