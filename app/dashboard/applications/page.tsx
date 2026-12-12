"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList, Clock, Loader2, Send, ShieldAlert } from "lucide-react";
import { PARTNER_LENDERS } from "@/lib/api/userClient";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { getStatusLabel } from "@/lib/i18n/ui";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import { useBorrower, useBorrowerSync } from "@/components/dashboard/BorrowerContext";

export default function ApplicationsPage() {
  const { lang, cases, activeCase, activeConsent, profile, busy, submitReferral } =
    useBorrower();
  const { offlineSimulated } = useBorrowerSync();
  const copy = getRedesignCopy(lang).dashboard.applications;
  const [selectedLender, setSelectedLender] = useState(PARTNER_LENDERS[0]?.id ?? "lender-gramin-odisha");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const confirmDialogRef = useFocusTrap<HTMLDivElement>({
    active: confirmOpen && Boolean(profile),
    onEscape: () => setConfirmOpen(false),
    initialFocus: "[data-autofocus]",
  });

  async function handleConfirmSubmit() {
    setConfirmOpen(false);
    const ok = await submitReferral(selectedLender);
    if (ok) {
      setSubmittedNotice(
        offlineSimulated
          ? copy.queuedOfflineNote
          : "Referral sent to Human Officer Review Queue."
      );
    }
  }

  const lenderName = PARTNER_LENDERS.find((l) => l.id === selectedLender)?.name ?? selectedLender;

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <h1 className="text-2xl font-black text-brand-heading">{copy.heading}</h1>
        <p className="mt-1 text-sm text-brand-ink-muted">{copy.subtitle}</p>

        {activeCase && profile ? (
          <div className="mt-5 space-y-3 rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
            <h2 className="text-sm font-extrabold text-brand-heading">{copy.submitCardTitle}</h2>
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                aria-label={copy.chooseLender}
                value={selectedLender}
                onChange={(e) => setSelectedLender(e.target.value)}
                className="min-h-touch flex-1 rounded-control border border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
              >
                {PARTNER_LENDERS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control bg-brand-saffron px-5 py-2.5 text-sm font-extrabold text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Prepare Referral
              </button>
            </div>
            {submittedNotice && (
              <p role="status" className="text-xs font-bold text-status-success">
                {submittedNotice}
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-control bg-brand-cream p-4 text-sm">
            <span className="font-semibold text-brand-ink">{copy.emptyTitle}</span>
            <Link
              href="/dashboard/assessment"
              className="inline-flex min-h-touch items-center rounded-control bg-brand-blue px-4 py-2 text-xs font-extrabold text-white"
            >
              Go to Assessment
            </Link>
          </div>
        )}
      </section>

      {/* Case List & Timelines */}
      <div className="space-y-4">
        {cases.map((c) => {
          const decided = c.status === "APPROVED" || c.status === "REJECTED" || c.status === "INFO_REQUESTED";
          const underReview = c.status === "NEEDS_OFFICER" || decided;
          return (
            <article key={c.id} className="space-y-4 rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-extrabold text-brand-heading">
                    <ClipboardList className="h-4 w-4 text-status-warning" />
                    {copy.refLabel}: <span className="font-mono">{c.referral?.externalRef ?? c.id.slice(0, 8)}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-brand-ink-muted">
                    Persona: {c.personaRef} · {copy.submittedOn}: {new Date(c.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-brand-blue px-3.5 py-1 text-xs font-extrabold text-white">
                  {getStatusLabel(lang, c.status)}
                </span>
              </div>

              {/* 4-Stage Tracker */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {copy.stages.map((stage, idx) => {
                  const done =
                    idx === 0 ||
                    (idx === 1 && (Boolean(c.referral) || underReview)) ||
                    (idx === 2 && underReview) ||
                    (idx === 3 && decided);
                  return (
                    <div
                      key={stage}
                      className={`flex items-center gap-2 rounded-control border px-3 py-2 text-xs font-bold ${
                        done
                          ? "border-status-success/40 bg-status-success-bg text-status-success"
                          : "border-brand-blue/15 bg-brand-muted text-brand-ink-muted dark:border-sky-300/20"
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Clock className="h-4 w-4 shrink-0" />}
                      <span>{stage}</span>
                    </div>
                  );
                })}
              </div>

              {c.referral?.reason && (
                <div className="rounded-control border border-brand-blue/15 bg-brand-cream p-3 text-xs dark:border-sky-300/20">
                  <p className="font-extrabold text-brand-heading">{copy.officerRemarks}:</p>
                  <p className="mt-1 text-brand-ink">{c.referral.reason}</p>
                </div>
              )}

              <p className="text-[11px] text-brand-ink-muted">
                {copy.lastUpdated}: {new Date(c.updatedAt).toLocaleString()}
              </p>
            </article>
          );
        })}
      </div>

      {/* 7.1 Prepare Referral Summary Confirmation Modal */}
      {confirmOpen && profile && (
        <div
          ref={confirmDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-referral-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
        >
          <div className="w-full max-w-md space-y-3 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-2xl dark:border-sky-300/25">
            <h2 id="confirm-referral-title" className="text-lg font-black text-brand-heading">Confirm Referral Submission</h2>
            <div className="rounded-control bg-brand-cream p-3 text-xs space-y-1.5">
              <p><strong>Lender Desk:</strong> {lenderName}</p>
              <p><strong>Consent Status:</strong> {activeConsent?.status ?? "ACTIVE"} ({activeConsent?.scopes.join(", ")})</p>
              <p>
                <strong>Assessment Summary:</strong>{" "}
                {profile.score !== null ? `${profile.score}/100 (${profile.band})` : "Insufficient Data (Escalated)"}
              </p>
            </div>
            <p className="flex items-start gap-2 rounded-control bg-brand-saffron-light p-3 text-xs font-bold text-brand-ink">
              <ShieldAlert className="h-4 w-4 shrink-0 text-status-warning" />
              Loan approval is NOT guaranteed. A human officer will review your referral and record a written decision.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                data-autofocus
                className="min-h-touch rounded-control border border-brand-blue/25 px-4 py-2 text-xs font-bold text-brand-ink dark:border-sky-300/25"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSubmit()}
                className="min-h-touch rounded-control bg-brand-blue px-5 py-2 text-xs font-extrabold text-white"
              >
                {copy.submitBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
