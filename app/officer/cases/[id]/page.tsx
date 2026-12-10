"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  FileCheck2,
  HelpCircle,
  Loader2,
  LogOut,
  MessageSquareWarning,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type {
  AuditEvent,
  CaseSummary,
  ConnectorResult,
  Consent,
} from "@/lib/contracts";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  fetchCaseDetail,
  OfficerApiError,
  submitOfficerDecision,
} from "../../_lib/api";
import type { OfficerSession } from "../../_lib/auth";
import {
  DEFAULT_CONFIDENCE_THRESHOLD,
  ensureMaskedRef,
  formatBandLabel,
  formatMaskedMetadataSummary,
  formatShortDateTime,
  MAX_DECISION_REASON_CHARS,
  MIN_DECISION_REASON_CHARS,
  validateDecisionReason,
} from "../../_lib/utils";
import {
  AiTierBadge,
  AssistedBadge,
  ConfidenceBadge,
  LangBadge,
  LiveSlaBadge,
  StatusPill,
} from "../../_components/Badges";
import { OfficerLoginCard } from "../../_components/OfficerLoginCard";
import { OfficerShell } from "../../_components/OfficerShell";

type OfficerDecisionChoice = "APPROVED" | "REJECTED" | "INFO_REQUESTED";

const FACTOR_LABELS: Record<string, string> = {
  income_stability: "Income Stability",
  inflow_outflow_ratio: "Inflow / Outflow Ratio",
  savings_regularity: "Savings Regularity",
  bill_consistency: "Bill Payment Consistency",
  txn_diversity: "Transaction Diversity",
};

const DECISION_META: Record<
  OfficerDecisionChoice,
  { label: string; buttonClass: string; badgeClass: string }
> = {
  APPROVED: {
    label: "Approve Referral",
    buttonClass:
      "bg-status-success text-white hover:bg-green-800 border-status-success",
    badgeClass: "bg-status-success-bg text-status-success",
  },
  REJECTED: {
    label: "Reject Referral",
    buttonClass:
      "bg-status-danger text-white hover:bg-red-800 border-status-danger",
    badgeClass: "bg-status-danger-bg text-status-danger",
  },
  INFO_REQUESTED: {
    label: "Request Info",
    buttonClass:
      "bg-brand-saffron text-brand-blue-dark hover:bg-amber-400 border-brand-saffron-dark",
    badgeClass: "bg-brand-saffron-light text-status-warning",
  },
};

export default function OfficerCaseDetailPage() {
  const params = useParams<{ id: string }>();
  const caseId = decodeURIComponent(params?.id ?? "");
  const auth = useAuth();
  const effectiveRole = auth.role ?? auth.profile?.role ?? null;

  const session: OfficerSession | null = useMemo(() => {
    if (!auth.user || effectiveRole !== "officer") {
      return null;
    }
    return {
      userId: auth.user.uid,
      maskedRef:
        auth.profile?.maskedRef ??
        ensureMaskedRef(auth.user.uid, "OFF"),
      email: auth.user.email ?? auth.profile?.email ?? "",
      role: "officer",
      authMode: "firebase",
    };
  }, [auth.profile?.email, auth.profile?.maskedRef, auth.user, effectiveRole]);

  const [caseData, setCaseData] = useState<CaseSummary | null>(null);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [connectorLogs, setConnectorLogs] = useState<ConnectorResult<unknown>[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Decision panel state
  const [reason, setReason] = useState("");
  const [pendingDecision, setPendingDecision] =
    useState<OfficerDecisionChoice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!session || !caseId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchCaseDetail(caseId);
      setCaseData(res.case);
      setConsent(res.consent);
      setConnectorLogs(res.connectorLogs);
      setAuditEvents(res.auditEvents);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load case details."
      );
    } finally {
      setLoading(false);
    }
  }, [caseId, session]);

  useEffect(() => {
    if (session && caseId) {
      void loadDetail();
    }
  }, [session, caseId, loadDetail]);

  useEffect(() => {
    if (!pendingDecision) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        setPendingDecision(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingDecision, submitting]);

  async function handleSignOut() {
    await auth.signOut();
    setCaseData(null);
  }

  const reasonValidation = validateDecisionReason(reason);
  const isConsentWithdrawn =
    consent?.status === "WITHDRAWN" || caseData?.status === "WITHDRAWN";
  const canDecide =
    session?.role === "officer" && !isConsentWithdrawn && Boolean(caseData);

  function openConfirmDialog(choice: OfficerDecisionChoice) {
    setDecisionError(null);
    setSuccessBanner(null);
    if (!reasonValidation.valid) {
      setDecisionError(
        reasonValidation.error ??
          `Written reason must be at least ${MIN_DECISION_REASON_CHARS} characters.`
      );
      return;
    }
    setPendingDecision(choice);
  }

  async function handleConfirmDecision() {
    if (!caseData || !pendingDecision || !session) return;

    const chosen = pendingDecision;
    const trimmedReason = reason.trim();
    setPendingDecision(null);
    setSubmitting(true);
    setDecisionError(null);
    setSuccessBanner(null);

    // Snapshot for optimistic UI rollback on error
    const previousCase = caseData;
    const previousAudit = auditEvents;
    const optimisticAt = new Date().toISOString();

    const optimisticCase: CaseSummary = {
      ...caseData,
      status: chosen,
      needsHuman: chosen === "INFO_REQUESTED",
      updatedAt: optimisticAt,
      referral: {
        id: caseData.referral?.id ?? "optimistic-ref",
        caseId: caseData.id,
        lenderRef: caseData.referral?.lenderRef ?? "LND-PARTNER-01",
        status: chosen,
        officerId: session.maskedRef,
        reason: trimmedReason,
        decidedAt: optimisticAt,
        createdAt: caseData.referral?.createdAt ?? optimisticAt,
      },
      timeline: [
        ...caseData.timeline,
        {
          status: chosen,
          at: optimisticAt,
          note: `${session.maskedRef}: ${trimmedReason}`,
        },
      ],
    };

    const optimisticEvent: AuditEvent = {
      id: `optimistic-aud-${Date.now()}`,
      ts: optimisticAt,
      actorType: "officer",
      actorRef: session.maskedRef,
      role: "officer",
      action:
        chosen === "APPROVED"
          ? "OFFICER_APPROVED"
          : chosen === "REJECTED"
          ? "OFFICER_REJECTED"
          : "OFFICER_INFO_REQUESTED",
      caseId: caseData.id,
      modelTier: "none",
      confidence: null,
      outputSummary: `Decision ${chosen}: ${trimmedReason}`,
    };

    setCaseData(optimisticCase);
    setAuditEvents((prev) => [optimisticEvent, ...prev]);

    try {
      const res = await submitOfficerDecision({
        caseId: caseData.id,
        decision: chosen,
        reason: trimmedReason,
      });

      setCaseData((curr) =>
        curr
          ? {
              ...curr,
              status: res.status,
              referral: res.referral ?? curr.referral,
              updatedAt: res.decidedAt,
            }
          : curr
      );
      setSuccessBanner(
        `Decision recorded (${res.status}) at ${formatShortDateTime(
          res.decidedAt
        )}.`
      );
      setReason("");
    } catch (err) {
      // Rollback optimistic update
      setCaseData(previousCase);
      setAuditEvents(previousAudit);
      if (err instanceof OfficerApiError) {
        setDecisionError(`${err.code}: ${err.message}`);
      } else {
        setDecisionError(
          err instanceof Error ? err.message : "Decision submission failed."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (auth.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-ink">
        <div className="flex items-center gap-3 rounded-card border border-brand-blue/15 bg-brand-surface px-6 py-4 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-brand-blue" aria-hidden="true" />
          <p className="text-lg font-medium text-brand-blue">Loading case...</p>
        </div>
      </div>
    );
  }

  if (!auth.user) {
    return <OfficerLoginCard onSignedIn={() => {}} />;
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream px-4 text-brand-ink">
        <div className="max-w-md space-y-4 rounded-card border border-red-300 bg-brand-surface p-6 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-status-danger" aria-hidden="true" />
          <h1 className="text-xl font-bold text-brand-blue">
            Officer Role Required
          </h1>
          <p className="text-sm text-brand-ink-muted">
            Your current account has role <code>{effectiveRole ?? "user"}</code>. Individual borrower case review is restricted to Officer accounts.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {effectiveRole === "admin" && (
              <Link
                href="/admin/dashboard"
                className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-white px-4 py-2 text-sm font-bold text-brand-blue hover:bg-brand-muted"
              >
                Back to Admin Dashboard
              </Link>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out &amp; Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <OfficerShell
      session={session}
      activeNav="case"
      usingFallback={false}
      onSignOut={() => void handleSignOut()}
    >
      <div className="mb-4">
        <Link
          href="/officer"
          className="inline-flex min-h-touch items-center gap-2 rounded-control border border-slate-300 bg-brand-surface px-4 py-2 text-sm font-semibold text-brand-blue transition hover:bg-brand-muted"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Review Queue
        </Link>
      </div>

      {loading && (
        <div
          aria-busy="true"
          className="space-y-4"
        >
          <div className="h-32 animate-pulse rounded-card bg-white" />
          <div className="h-56 animate-pulse rounded-card bg-white" />
        </div>
      )}

      {!loading && loadError && (
        <div
          role="alert"
          className="rounded-card border border-red-300 bg-status-danger-bg p-6 text-status-danger"
        >
          <h1 className="text-xl font-bold">Unable to load case</h1>
          <p className="mt-1 text-sm">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadDetail()}
            className="mt-4 min-h-touch rounded-control border border-red-400 bg-white px-4 py-2 text-sm font-bold text-status-danger"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !loadError && !caseData && (
        <div className="rounded-card border border-slate-200 bg-brand-surface p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-brand-blue">Case not found</h1>
          <p className="mt-1 text-sm text-brand-ink-muted">
            No case record was returned for ID <code>{caseId}</code>.
          </p>
        </div>
      )}

      {!loading && !loadError && caseData && (
        <div className="space-y-6">
          {/* Consent Withdrawn Alert */}
          {isConsentWithdrawn && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-card border-2 border-status-danger bg-status-danger-bg p-5 text-status-danger"
            >
              <AlertOctagon className="mt-0.5 h-7 w-7 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold">
                  Consent WITHDRAWN — Processing Halted
                </h2>
                <p className="mt-1 text-sm">
                  The borrower withdrew consent
                  {consent?.withdrawnAt
                    ? ` on ${formatShortDateTime(consent.withdrawnAt)}`
                    : ""}
                  . Derived profiles are purged and officer approval/rejection
                  decisions are blocked (<code>409 CONSENT_WITHDRAWN</code>).
                </p>
              </div>
            </div>
          )}

          {/* Success banner */}
          {successBanner && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-green-400 bg-status-success-bg p-4 text-status-success"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span className="text-base font-bold">{successBanner}</span>
              </div>
              <Link
                href="/officer"
                className="inline-flex min-h-touch items-center rounded-control bg-status-success px-4 py-2 text-sm font-bold text-white hover:bg-green-800"
              >
                Return to Queue
              </Link>
            </div>
          )}

          {/* Case Header Summary */}
          <section
            aria-labelledby="case-header-title"
            className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h1
                    id="case-header-title"
                    className="text-2xl font-bold text-brand-blue"
                  >
                    {caseData.maskedUserRef}
                  </h1>
                  <span className="rounded bg-slate-100 px-2.5 py-1 font-mono text-xs text-brand-ink-muted">
                    Case: {caseData.id}
                  </span>
                  <StatusPill status={caseData.status} />
                  <LiveSlaBadge
                    slaDueAt={caseData.slaDueAt}
                    slaBreached={caseData.slaBreached}
                    status={caseData.status}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <LangBadge lang={caseData.lang} />
                  <AssistedBadge
                    assistedMode={caseData.assistedMode}
                    helperId={
                      caseData.assistedMode
                        ? ensureMaskedRef(caseData.helperId, "HLP")
                        : null
                    }
                  />
                  <ConfidenceBadge confidence={caseData.confidence} />
                  <AiTierBadge tier={caseData.aiTier} />
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-brand-ink-muted">
                    Persona: {caseData.personaRef} (Synthetic)
                  </span>
                </div>

                {caseData.userQuery && (
                  <div className="rounded-control border border-slate-200 bg-brand-cream p-3.5 text-sm">
                    <span className="font-semibold text-brand-blue">
                      Borrower Query:
                    </span>{" "}
                    <span className="text-brand-ink">{caseData.userQuery}</span>
                  </div>
                )}
              </div>

              {/* Score Card */}
              <div className="min-w-[220px] rounded-card border border-brand-blue/20 bg-brand-cream p-4 text-left lg:text-right">
                <div className="text-xs font-bold uppercase tracking-wider text-brand-ink-muted">
                  Deterministic Cash-Flow Score
                </div>
                {caseData.profile &&
                caseData.profile.dataSufficient &&
                caseData.profile.score !== null ? (
                  <>
                    <div className="mt-1 text-3xl font-extrabold text-brand-blue">
                      {caseData.profile.score}
                      <span className="text-base font-semibold text-brand-ink-muted">
                        /100
                      </span>
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-brand-saffron-dark">
                      Band: {formatBandLabel(caseData.profile.band)}
                    </div>
                  </>
                ) : (
                  <div className="mt-1 text-xl font-bold text-status-warning">
                    Insufficient Data
                  </div>
                )}
                <div className="mt-2 text-xs text-brand-ink-muted">
                  Updated {formatShortDateTime(caseData.updatedAt)}
                </div>
              </div>
            </div>
          </section>

          {/* Main 2-column grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left 2 columns: Clinical/Financial Explanation, Flagging, Subscores, Logs */}
            <div className="space-y-6 lg:col-span-2">
              {/* Why Was This Flagged */}
              <section
                aria-labelledby="flagged-heading"
                className="rounded-card border border-amber-300 bg-brand-surface p-6 shadow-sm"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert
                    className="h-6 w-6 text-status-warning"
                    aria-hidden="true"
                  />
                  <h2
                    id="flagged-heading"
                    className="text-xl font-bold text-brand-blue"
                  >
                    Why Was This Flagged?
                  </h2>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-control border border-slate-200 bg-brand-cream p-3.5">
                    <div className="text-xs font-semibold uppercase text-brand-ink-muted">
                      Confidence vs Threshold
                    </div>
                    <div className="mt-1 text-lg font-bold text-brand-blue">
                      {caseData.confidence !== null &&
                      caseData.confidence !== undefined
                        ? `${Math.round(caseData.confidence * 100)}%`
                        : "N/A"}{" "}
                      <span className="text-sm font-normal text-brand-ink-muted">
                        (min {Math.round(DEFAULT_CONFIDENCE_THRESHOLD * 100)}%)
                      </span>
                    </div>
                  </div>

                  <div className="rounded-control border border-slate-200 bg-brand-cream p-3.5">
                    <div className="text-xs font-semibold uppercase text-brand-ink-muted">
                      Data Sufficiency
                    </div>
                    <div className="mt-1 text-lg font-bold text-brand-blue">
                      {caseData.profile?.dataSufficient
                        ? "Sufficient"
                        : "Insufficient Data"}
                    </div>
                    {caseData.profile?.monthsAnalyzed !== undefined && (
                      <div className="text-xs text-brand-ink-muted">
                        {caseData.profile.monthsAnalyzed} months analyzed ·{" "}
                        {caseData.profile.bureauScenario ?? "N/A"}
                      </div>
                    )}
                  </div>

                  <div className="rounded-control border border-slate-200 bg-brand-cream p-3.5">
                    <div className="text-xs font-semibold uppercase text-brand-ink-muted">
                      Human Review Flag
                    </div>
                    <div className="mt-1 text-lg font-bold text-brand-blue">
                      {caseData.needsHuman ? "Required" : "Not Required"}
                    </div>
                    <div className="text-xs text-brand-ink-muted">
                      SLA Due: {formatShortDateTime(caseData.slaDueAt)}
                    </div>
                  </div>
                </div>

                <p className="mt-4 rounded-control border border-amber-200 bg-brand-saffron-light/60 p-3.5 text-sm font-medium text-brand-ink">
                  <span className="font-bold text-brand-blue-dark">
                    Escalation Reason:{" "}
                  </span>
                  {caseData.escalationReason ??
                    "No automatic escalation reason recorded."}
                </p>
              </section>

              {/* Consent Record Summary */}
              <section
                aria-labelledby="consent-heading"
                className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FileCheck2
                      className="h-6 w-6 text-brand-blue"
                      aria-hidden="true"
                    />
                    <h2
                      id="consent-heading"
                      className="text-xl font-bold text-brand-blue"
                    >
                      Consent Record Summary
                    </h2>
                  </div>
                  {consent && (
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-bold uppercase ${
                        consent.status === "ACTIVE"
                          ? "border-green-300 bg-status-success-bg text-status-success"
                          : "border-red-300 bg-status-danger-bg text-status-danger"
                      }`}
                    >
                      {consent.status}
                    </span>
                  )}
                </div>

                {consent ? (
                  <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="font-semibold text-brand-ink-muted">
                        Consent ID &amp; Purpose
                      </dt>
                      <dd className="mt-1 font-medium text-brand-ink">
                        <code className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                          {consent.id}
                        </code>
                        {consent.purpose}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-brand-ink-muted">
                        Validity Window
                      </dt>
                      <dd className="mt-1 font-medium text-brand-ink">
                        {formatShortDateTime(consent.validFrom)} →{" "}
                        {formatShortDateTime(consent.validTo)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="font-semibold text-brand-ink-muted">
                        Consented Scopes
                      </dt>
                      <dd className="mt-1.5 flex flex-wrap gap-2">
                        {consent.scopes.map((scope) => (
                          <span
                            key={scope}
                            className="rounded-md border border-brand-blue/25 bg-brand-blue/5 px-2.5 py-1 text-xs font-semibold text-brand-blue"
                          >
                            {scope}
                          </span>
                        ))}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-3 text-sm text-brand-ink-muted">
                    No consent record linked to this case.
                  </p>
                )}
              </section>

              {/* Deterministic ReasonCodes & Factor Sub-Scores */}
              <section
                aria-labelledby="scoring-heading"
                className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm"
              >
                <h2
                  id="scoring-heading"
                  className="text-xl font-bold text-brand-blue"
                >
                  Deterministic ReasonCodes &amp; Factor Sub-Scores
                </h2>

                {caseData.profile ? (
                  <div className="mt-4 space-y-6">
                    <div>
                      <h3 className="text-sm font-bold uppercase tracking-wide text-brand-ink-muted">
                        Reason Codes
                      </h3>
                      <ul className="mt-2 space-y-2">
                        {caseData.profile.reasons.map((r) => (
                          <li
                            key={r.code}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-slate-200 bg-brand-cream px-4 py-2.5 text-sm"
                          >
                            <span className="font-mono font-bold text-brand-blue">
                              {r.code}
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="text-brand-ink-muted">
                                Weight:{" "}
                                <strong className="text-brand-ink">
                                  {(r.weight * 100).toFixed(0)}%
                                </strong>
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                                  r.direction === "positive"
                                    ? "bg-status-success-bg text-status-success"
                                    : r.direction === "negative"
                                    ? "bg-status-danger-bg text-status-danger"
                                    : "bg-slate-200 text-slate-800"
                                }`}
                              >
                                {r.direction}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {caseData.profile.subScores &&
                      caseData.profile.subScores.length > 0 && (
                        <div>
                          <h3 className="text-sm font-bold uppercase tracking-wide text-brand-ink-muted">
                            Per-Factor Sub-Scores
                          </h3>
                          <div className="mt-2 space-y-3">
                            {caseData.profile.subScores.map((sub) => (
                              <div
                                key={sub.factor}
                                className="rounded-control border border-slate-200 p-3.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                  <span className="font-semibold text-brand-ink">
                                    {FACTOR_LABELS[sub.factor] ?? sub.factor}
                                  </span>
                                  <span className="text-brand-ink-muted">
                                    Raw:{" "}
                                    <strong className="text-brand-blue">
                                      {sub.rawScore}/100
                                    </strong>{" "}
                                    · Weight:{" "}
                                    <strong>
                                      {(sub.weight * 100).toFixed(0)}%
                                    </strong>{" "}
                                    · Weighted:{" "}
                                    <strong>
                                      {sub.weightedScore.toFixed(1)}
                                    </strong>
                                  </span>
                                </div>
                                <div
                                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                                  role="progressbar"
                                  aria-valuenow={sub.rawScore}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label={`${FACTOR_LABELS[sub.factor] ?? sub.factor} score ${sub.rawScore} out of 100`}
                                >
                                  <div
                                    className="h-full rounded-full bg-brand-blue"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.max(0, sub.rawScore)
                                      )}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-brand-ink-muted">
                    No cash-flow profile available (either not yet built or purged on
                    consent withdrawal).
                  </p>
                )}
              </section>

              {/* AI Explanation & Connector Call Log */}
              <section
                aria-labelledby="explanation-heading"
                className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="explanation-heading"
                    className="text-xl font-bold text-brand-blue"
                  >
                    AI Explanation &amp; Connector Call Log
                  </h2>
                  <AiTierBadge tier={caseData.aiTier} />
                </div>

                {caseData.explanation ? (
                  <div className="mt-4 space-y-4">
                    <p className="rounded-control border border-slate-200 bg-brand-cream p-4 text-base text-brand-ink">
                      {caseData.explanation.explanation}
                    </p>

                    {caseData.explanation.next_steps.length > 0 && (
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wide text-brand-ink-muted">
                          Recommended Next Steps Shown to Borrower
                        </h3>
                        <ul className="mt-2 space-y-2">
                          {caseData.explanation.next_steps.map((step) => (
                            <li
                              key={step.id}
                              className="rounded-control border border-slate-200 p-3 text-sm"
                            >
                              <div className="font-bold text-brand-blue">
                                {step.title}{" "}
                                <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-brand-ink-muted">
                                  Effort: {step.effort}
                                </span>
                              </div>
                              <div className="mt-0.5 text-brand-ink-muted">
                                {step.why}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-brand-ink-muted">
                    No AI explanation generated for this case.
                  </p>
                )}

                <div className="mt-6 border-t border-slate-200 pt-5">
                  <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-brand-ink-muted">
                    <Cpu className="h-4 w-4 text-brand-blue" aria-hidden="true" />
                    Connector Call Log Summary
                  </h3>
                  {connectorLogs.length > 0 ? (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-brand-ink-muted">
                            <th className="py-2 pr-4">Connector</th>
                            <th className="py-2 pr-4">Status</th>
                            <th className="py-2 pr-4">Latency</th>
                            <th className="py-2">Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {connectorLogs.map((log, idx) => (
                            <tr
                              key={`${log.name}-${idx}`}
                              className="border-b border-slate-100"
                            >
                              <td className="py-2.5 pr-4 font-mono font-semibold text-brand-ink">
                                {log.name}
                              </td>
                              <td className="py-2.5 pr-4">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    log.ok
                                      ? "bg-status-success-bg text-status-success"
                                      : "bg-status-danger-bg text-status-danger"
                                  }`}
                                >
                                  {log.ok ? "OK" : "FAILED"}
                                </span>
                              </td>
                              <td className="py-2.5 pr-4 text-brand-ink-muted">
                                {log.latencyMs} ms
                              </td>
                              <td className="py-2.5 text-brand-ink-muted">
                                {log.error ?? "Completed"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-brand-ink-muted">
                      No connector calls recorded.
                    </p>
                  )}
                </div>
              </section>
            </div>

            {/* Right column: Decision Panel + Full Case Audit Trail */}
            <div className="space-y-6">
              {/* Officer Decision Panel */}
              <section
                aria-labelledby="decision-heading"
                className="rounded-card border-2 border-brand-blue bg-brand-surface p-6 shadow-sm"
              >
                <h2
                  id="decision-heading"
                  className="text-xl font-bold text-brand-blue"
                >
                  Officer Decision Panel
                </h2>
                <p className="mt-1 text-sm text-brand-ink-muted">
                  A written justification ({MIN_DECISION_REASON_CHARS}–
                  {MAX_DECISION_REASON_CHARS} chars) is mandatory and logged
                  immutably.
                </p>

                {session.role !== "officer" && (
                  <div
                    role="note"
                    className="mt-4 rounded-control border border-amber-300 bg-brand-saffron-light p-3.5 text-sm text-brand-blue-dark"
                  >
                    <p className="font-semibold">
                      Signed in as Admin (read-only for decisions).
                    </p>
                    <p className="mt-1">
                      Only the <code className="font-mono">officer</code> role
                      may submit decisions. Sign out and sign in with an Officer account to record a decision.
                    </p>
                  </div>
                )}

                {decisionError && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-control border border-red-300 bg-status-danger-bg p-3 text-sm font-medium text-status-danger"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{decisionError}</span>
                  </div>
                )}

                <div className="mt-4">
                  <label
                    htmlFor="decision-reason"
                    className="block text-sm font-bold text-brand-ink"
                  >
                    Written Decision Reason{" "}
                    <span className="text-status-danger">*</span>
                  </label>
                  <textarea
                    id="decision-reason"
                    rows={4}
                    maxLength={MAX_DECISION_REASON_CHARS}
                    disabled={!canDecide || submitting}
                    value={reason}
                    onChange={(e) => {
                      setReason(e.target.value);
                      if (decisionError) setDecisionError(null);
                    }}
                    placeholder="Enter clear, objective cash-flow rationale (minimum 15 characters)..."
                    className="mt-1.5 w-full rounded-control border border-slate-300 bg-white p-3 text-sm text-brand-ink disabled:bg-slate-100"
                    aria-describedby="reason-counter"
                  />
                  <div
                    id="reason-counter"
                    className="mt-1.5 flex items-center justify-between text-xs font-semibold"
                  >
                    <span
                      className={
                        reasonValidation.valid
                          ? "text-status-success"
                          : "text-status-warning"
                      }
                    >
                      {reasonValidation.valid
                        ? "Minimum length satisfied"
                        : `${reasonValidation.remainingChars} more character(s) required (min ${MIN_DECISION_REASON_CHARS})`}
                    </span>
                    <span className="text-brand-ink-muted">
                      {reasonValidation.trimmedLength}/{MAX_DECISION_REASON_CHARS}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3">
                  <button
                    type="button"
                    disabled={!canDecide || submitting}
                    onClick={() => openConfirmDialog("APPROVED")}
                    className="flex min-h-touch w-full items-center justify-center gap-2 rounded-control border bg-status-success px-4 py-3 text-base font-bold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    Approve
                  </button>

                  <button
                    type="button"
                    disabled={!canDecide || submitting}
                    onClick={() => openConfirmDialog("INFO_REQUESTED")}
                    className="flex min-h-touch w-full items-center justify-center gap-2 rounded-control border border-brand-saffron-dark bg-brand-saffron px-4 py-3 text-base font-bold text-brand-blue-dark transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <HelpCircle className="h-5 w-5" aria-hidden="true" />
                    Request Info
                  </button>

                  <button
                    type="button"
                    disabled={!canDecide || submitting}
                    onClick={() => openConfirmDialog("REJECTED")}
                    className="flex min-h-touch w-full items-center justify-center gap-2 rounded-control border bg-status-danger px-4 py-3 text-base font-bold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <XCircle className="h-5 w-5" aria-hidden="true" />
                    Reject
                  </button>
                </div>

                {caseData.referral && (
                  <div className="mt-5 rounded-control border border-slate-200 bg-brand-cream p-3.5 text-xs">
                    <div className="font-bold uppercase text-brand-blue">
                      Current Referral Record
                    </div>
                    <div className="mt-1 text-brand-ink">
                      Lender: <code>{caseData.referral.lenderRef}</code> · Status:{" "}
                      <strong>{caseData.referral.status}</strong>
                    </div>
                    {caseData.referral.reason && (
                      <div className="mt-1 text-brand-ink-muted">
                        Note: {caseData.referral.reason}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Full Case Audit Trail Timeline */}
              <section
                aria-labelledby="timeline-heading"
                className="rounded-card border border-slate-200 bg-brand-surface p-6 shadow-sm"
              >
                <h2
                  id="timeline-heading"
                  className="text-xl font-bold text-brand-blue"
                >
                  Case Audit Trail Timeline
                </h2>

                {auditEvents.length > 0 ? (
                  <ol className="mt-4 space-y-4 border-l-2 border-brand-blue/25 pl-4">
                    {auditEvents.map((ev) => (
                      <li key={ev.id} className="relative">
                        <span
                          className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-saffron ring-2 ring-white"
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-brand-ink-muted">
                          <span className="flex items-center gap-1 font-semibold text-brand-blue">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatShortDateTime(ev.ts)}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                            {ensureMaskedRef(ev.actorRef)}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-brand-ink">
                          {ev.action}
                        </div>
                        <p className="text-xs text-brand-ink-muted">
                          {formatMaskedMetadataSummary(ev)}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <ol className="mt-4 space-y-3 border-l-2 border-brand-blue/25 pl-4">
                    {caseData.timeline.map((item, idx) => (
                      <li key={`${item.status}-${idx}`} className="relative">
                        <span
                          className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-saffron ring-2 ring-white"
                          aria-hidden="true"
                        />
                        <div className="text-xs text-brand-ink-muted">
                          {formatShortDateTime(item.at)}
                        </div>
                        <div className="text-sm font-bold text-brand-blue">
                          {item.status}
                        </div>
                        {item.note && (
                          <div className="text-xs text-brand-ink-muted">
                            {item.note}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {pendingDecision && caseData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <div className="w-full max-w-lg rounded-card border border-slate-200 bg-brand-surface p-6 shadow-xl">
            <div className="flex items-center gap-2.5 text-brand-blue">
              <MessageSquareWarning className="h-6 w-6 text-brand-saffron-dark" aria-hidden="true" />
              <h2 id="confirm-dialog-title" className="text-xl font-bold">
                Confirm Officer Decision
              </h2>
            </div>

            <p className="mt-3 text-sm text-brand-ink-muted">
              You are about to record an immutable decision for{" "}
              <strong className="text-brand-blue">{caseData.maskedUserRef}</strong>{" "}
              (<code className="text-xs">{caseData.id}</code>).
            </p>

            <div className="mt-4 space-y-2 rounded-control border border-slate-200 bg-brand-cream p-4 text-sm">
              <div>
                <span className="font-semibold text-brand-ink-muted">
                  Decision:{" "}
                </span>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${DECISION_META[pendingDecision].badgeClass}`}
                >
                  {DECISION_META[pendingDecision].label} ({pendingDecision})
                </span>
              </div>
              <div>
                <span className="font-semibold text-brand-ink-muted">
                  Reason:
                </span>
                <p className="mt-1 whitespace-pre-wrap text-brand-ink">
                  {reason.trim()}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDecision(null)}
                className="min-h-touch rounded-control border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-brand-ink hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDecision()}
                className={`min-h-touch rounded-control border px-5 py-2.5 text-sm font-bold ${DECISION_META[pendingDecision].buttonClass}`}
              >
                Confirm &amp; Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </OfficerShell>
  );
}
