"use client";

import React, { useState } from "react";
import { CheckCircle2, UserCheck, X } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import type { AssistedSessionState } from "@/lib/api/userClient";
import { getUiExtras, t } from "@/lib/i18n/ui";

export interface AssistedModePanelProps {
  lang: Lang;
  onStart: (session: AssistedSessionState) => void;
  onCancel: () => void;
}

export function AssistedModePanel({
  lang,
  onStart,
  onCancel,
}: AssistedModePanelProps) {
  const ui = getUiExtras(lang);
  const [helperId, setHelperId] = useState("CSC-OD-104");
  const [centreCode, setCentreCode] = useState("OD-CTC-104");
  const [consentChecked, setConsentChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedHelper = helperId.trim();
    const trimmedCentre = centreCode.trim();
    if (trimmedHelper.length < 3 || trimmedCentre.length < 2 || !consentChecked) {
      setError(ui.assisted.validationError);
      return;
    }
    setError(null);
    onStart({
      active: true,
      helperId: trimmedHelper,
      centreCode: trimmedCentre,
      startedAt: new Date().toISOString(),
    });
  };

  return (
    <section
      aria-labelledby="assisted-mode-heading"
      className="rounded-card border-2 border-brand-saffron-dark bg-brand-surface p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-saffron text-brand-blue-dark">
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="assisted-mode-heading"
              className="text-xl font-extrabold text-brand-heading"
            >
              {ui.assisted.entryTitle}
            </h2>
            <p className="text-sm text-brand-ink-muted">{ui.assisted.entryDesc}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-control border border-brand-blue/20 text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
          aria-label={ui.assisted.cancelButton}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="helper-id-input"
            className="mb-1 block text-sm font-bold text-brand-heading"
          >
            {t(lang, "assisted.helperIdLabel")}
          </label>
          <input
            id="helper-id-input"
            type="text"
            value={helperId}
            onChange={(e) => setHelperId(e.target.value)}
            placeholder={ui.assisted.helperIdPlaceholder}
            className="min-h-touch w-full rounded-control border-2 border-brand-blue/30 bg-brand-cream px-3 py-2 text-base font-medium text-brand-ink focus:border-brand-blue dark:border-sky-300/25"
          />
        </div>

        <div>
          <label
            htmlFor="centre-code-input"
            className="mb-1 block text-sm font-bold text-brand-heading"
          >
            {t(lang, "assisted.centreCodeLabel")}
          </label>
          <input
            id="centre-code-input"
            type="text"
            value={centreCode}
            onChange={(e) => setCentreCode(e.target.value)}
            placeholder={ui.assisted.centreCodePlaceholder}
            className="min-h-touch w-full rounded-control border-2 border-brand-blue/30 bg-brand-cream px-3 py-2 text-base font-medium text-brand-ink focus:border-brand-blue dark:border-sky-300/25"
          />
        </div>

        <label className="flex min-h-touch cursor-pointer items-start gap-3 rounded-control border border-brand-blue/20 bg-brand-cream p-3 dark:border-sky-300/20">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-1 h-6 w-6 shrink-0 accent-brand-blue"
          />
          <span className="text-sm font-semibold text-brand-ink">
            {t(lang, "assisted.confirmUser")}
          </span>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-control border border-status-danger bg-status-danger-bg px-3 py-2 text-sm font-bold text-status-danger"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="inline-flex min-h-touch min-w-touch flex-1 items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-3 text-base font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ui.assisted.startButton}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-control border-2 border-brand-blue/30 bg-brand-surface px-4 py-3 text-base font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{ui.assisted.cancelButton}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
