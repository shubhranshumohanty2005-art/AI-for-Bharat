"use client";

import React, { useState } from "react";
import { CheckSquare, FileCheck2, Loader2, Square, Trash2 } from "lucide-react";
import { CONSENT_SCOPES, type ConsentScope } from "@/lib/contracts";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { t } from "@/lib/i18n";
import { useBorrower } from "@/components/dashboard/BorrowerContext";

export default function ConsentCenterPage() {
  const {
    lang,
    activeConsent,
    consentHistory,
    assistedSession,
    busy,
    grantConsent,
    withdrawActiveConsent,
  } = useBorrower();
  const copy = getRedesignCopy(lang).dashboard.consentCenter;

  const [scopes, setScopes] = useState<Record<ConsentScope, boolean>>({
    upi_summary: true,
    ledger: true,
    bill_payments: true,
    assisted_help: Boolean(assistedSession?.active),
  });
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const withdrawDialogRef = useFocusTrap<HTMLDivElement>({
    active: confirmWithdraw,
    onEscape: () => setConfirmWithdraw(false),
    initialFocus: "[data-autofocus]",
  });

  function toggleScope(scope: ConsentScope) {
    setScopes((prev) => ({ ...prev, [scope]: !prev[scope] }));
  }

  async function handleGrant() {
    const selected = CONSENT_SCOPES.filter((s) => scopes[s]);
    if (selected.length === 0) return;
    await grantConsent(selected);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <h1 className="text-2xl font-black text-brand-heading">{copy.heading}</h1>
        <p className="mt-1 text-sm text-brand-ink-muted">{copy.subtitle}</p>

        {/* Active Consent Banner */}
        <div className="mt-5 rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase text-brand-heading">
                {copy.activeCardTitle}
              </p>
              {activeConsent ? (
                <p className="mt-1 text-sm font-bold text-status-success">
                  ACTIVE · ID: <span className="font-mono">{activeConsent.id.slice(0, 8)}</span> · Valid until{" "}
                  {new Date(activeConsent.validTo).toLocaleDateString()}
                </p>
              ) : (
                <p className="mt-1 text-sm text-brand-ink-muted">{copy.noActiveConsent}</p>
              )}
            </div>

            {activeConsent && (
              <button
                type="button"
                onClick={() => setConfirmWithdraw(true)}
                className="inline-flex min-h-touch items-center gap-2 rounded-control border-2 border-status-danger bg-status-danger-bg px-4 py-2 text-xs font-extrabold text-status-danger hover:bg-red-700 hover:text-white dark:hover:bg-red-600"
              >
                <Trash2 className="h-4 w-4" />
                {copy.withdrawBtn}
              </button>
            )}
          </div>
        </div>

        {/* Disclosure Table */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-control bg-brand-muted p-3 text-xs">
            <p className="font-extrabold text-brand-heading">{copy.accessedLabel}</p>
            <p className="mt-1 text-brand-ink-muted">{t(lang, "consent.dataTypesDesc")}</p>
          </div>
          <div className="rounded-control bg-brand-muted p-3 text-xs">
            <p className="font-extrabold text-brand-heading">{copy.whyLabel}</p>
            <p className="mt-1 text-brand-ink-muted">{t(lang, "consent.purposeText")}</p>
          </div>
          <div className="rounded-control bg-brand-muted p-3 text-xs">
            <p className="font-extrabold text-brand-heading">{copy.retentionLabel}</p>
            <p className="mt-1 text-brand-ink-muted">90 days profile · 1 year masked audit log</p>
          </div>
          <div className="rounded-control bg-brand-muted p-3 text-xs">
            <p className="font-extrabold text-brand-heading">{copy.whoLabel}</p>
            <p className="mt-1 text-brand-ink-muted">{t(lang, "consent.whoCanSeeText")}</p>
          </div>
        </div>

        {/* Granular Toggles */}
        <div className="mt-5 space-y-3">
          {CONSENT_SCOPES.map((scope) => {
            const on = scopes[scope];
            return (
              <button
                key={scope}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggleScope(scope)}
                className={`flex min-h-touch w-full items-center justify-between gap-3 rounded-control border-2 p-4 text-left transition-colors ${
                  on
                    ? "border-brand-blue bg-brand-cream dark:border-sky-400"
                    : "border-brand-blue/20 bg-brand-surface opacity-85 dark:border-sky-300/20"
                }`}
              >
                <div>
                  <p className="text-sm font-extrabold text-brand-heading">
                    {t(lang, `consent.scopes.${scope}.label`)}
                  </p>
                  <p className="text-xs text-brand-ink-muted">
                    {t(lang, `consent.scopes.${scope}.description`)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-black text-brand-heading">
                  {on ? <CheckSquare className="h-5 w-5 text-status-success" /> : <Square className="h-5 w-5" />}
                  {on ? "ON" : "OFF"}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGrant()}
          className="mt-5 inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-5 py-3 text-sm font-extrabold text-white hover:bg-brand-blue-dark disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}
          {activeConsent ? copy.updateConsentBtn : copy.giveConsentBtn}
        </button>
      </section>

      {/* Consent History */}
      {consentHistory.length > 0 && (
        <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
          <h2 className="text-base font-extrabold text-brand-heading">{copy.historyTitle}</h2>
          <div className="mt-3 space-y-2">
            {consentHistory.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-brand-cream p-3 text-xs">
                <span className="font-mono font-bold text-brand-heading">{item.id.slice(0, 8)}</span>
                <span>{item.scopes.join(", ")}</span>
                <span
                  className={`rounded px-2 py-0.5 font-extrabold ${
                    item.status === "ACTIVE"
                      ? "bg-status-success-bg text-status-success"
                      : "bg-status-danger-bg text-status-danger"
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {confirmWithdraw && (
        <div
          ref={withdrawDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
        >
          <div className="w-full max-w-md rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-xl dark:border-sky-300/25">
            <h2 id="withdraw-confirm-title" className="text-lg font-black text-status-danger">{t(lang, "withdraw.title")}</h2>
            <p className="mt-2 text-sm text-brand-ink">{t(lang, "withdraw.description")}</p>
            <p className="mt-1 text-xs font-bold text-status-danger">{t(lang, "withdraw.warning")}</p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmWithdraw(false)}
                data-autofocus
                className="min-h-touch rounded-control border border-brand-blue/25 px-4 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
              >
                {t(lang, "withdraw.cancelBtn")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmWithdraw(false);
                  await withdrawActiveConsent();
                }}
                className="min-h-touch rounded-control bg-red-700 px-4 py-2 text-sm font-extrabold text-white dark:bg-red-600"
              >
                {t(lang, "withdraw.confirmBtn")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
