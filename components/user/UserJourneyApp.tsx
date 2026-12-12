"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type {
  CaseSummary,
  CashflowProfile,
  Consent,
  ConsentScope,
  Explanation,
  Lang,
  SchemeMatch,
  SimulateFailureMode,
  SyncStatus,
} from "@/lib/contracts";
import {
  getAuthHeaders,
  loadAssistedSession,
  realUserClient,
  saveAssistedSession,
  UserApiError,
  type AssistedSessionState,
  type UserJourneyApi,
} from "@/lib/api/userClient";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { ensureAllLocales } from "@/lib/i18n";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";
import { getStatusLabel, t } from "@/lib/i18n/ui";
import { useSyncStatus } from "@/lib/offline/useSyncStatus";
import { AppShell } from "@/components/user/AppShell";
import { WelcomeScreen } from "@/components/user/WelcomeScreen";
import { ConsentScreen } from "@/components/user/ConsentScreen";
import {
  FriendlyErrorBanner,
  JourneySkeleton,
} from "@/components/user/SkeletonAndError";

const StepFallback = () => <JourneySkeleton label="Loading..." />;

const SayItScreen = dynamic(
  () => import("@/components/user/SayItScreen").then((mod) => mod.SayItScreen),
  { loading: StepFallback }
);

const CheckItScreen = dynamic(
  () =>
    import("@/components/user/CheckItScreen").then((mod) => mod.CheckItScreen),
  { loading: StepFallback }
);

const ResultScreen = dynamic(
  () =>
    import("@/components/user/ResultScreen").then((mod) => mod.ResultScreen),
  { loading: StepFallback }
);

const TimelineView = dynamic(
  () =>
    import("@/components/user/TimelineView").then((mod) => mod.TimelineView),
  { loading: StepFallback }
);

const WithdrawConsentModal = dynamic(
  () =>
    import("@/components/user/WithdrawConsentModal").then(
      (mod) => mod.WithdrawConsentModal
    ),
  { ssr: false }
);

const WithdrawnConfirmationCard = dynamic(
  () =>
    import("@/components/user/WithdrawConsentModal").then(
      (mod) => mod.WithdrawnConfirmationCard
    ),
  { loading: StepFallback }
);

export type JourneyView =
  | "welcome"
  | "consent"
  | "say-it"
  | "check-it"
  | "result"
  | "timeline"
  | "withdrawn";

export interface UserJourneyAppProps {
  api?: UserJourneyApi;
  initialLang?: Lang;
}

export function UserJourneyApp({
  api = realUserClient,
  initialLang = "en",
}: UserJourneyAppProps) {
  const auth = useOptionalAuth();
  const [lang, setLang] = useState<Lang>(initialLang);
  const [view, setView] = useState<JourneyView>("welcome");
  const [selectedPersonaId, setSelectedPersonaId] = useState("veg-vendor");
  const [simulateMode, setSimulateMode] = useState<SimulateFailureMode>("none");
  const [userId, setUserId] = useState<string | null>(null);
  const effectiveUserId = userId ?? auth?.user?.uid ?? null;
  const [assistedSession, setAssistedSession] =
    useState<AssistedSessionState | null>(null);

  const [consent, setConsent] = useState<Consent | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [caseStatus, setCaseStatus] = useState<CaseSummary["status"]>("SUBMITTED");
  const [userQuery, setUserQuery] = useState("");
  const [profile, setProfile] = useState<CashflowProfile | null>(null);
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [schemes, setSchemes] = useState<SchemeMatch[]>([]);
  const [caseSummary, setCaseSummary] = useState<CaseSummary | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [offlineSimulated, setOfflineSimulated] = useState(false);
  const [pendingLender, setPendingLender] = useState<string | null>(null);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);

  const sync = useSyncStatus();
  useLocaleLoaded(lang);

  useEffect(() => {
    setAssistedSession(loadAssistedSession());
  }, []);

  useEffect(() => {
    if (!auth) return;
    if (auth.user?.uid) {
      setUserId(auth.user.uid);
    } else if (!auth.loading) {
      setUserId(null);
    }
  }, [auth]);

  const refreshCaseAfterSync = useCallback(async () => {
    if (!caseSummary) return;
    if (api.getCase) {
      try {
        const refreshed = await api.getCase(caseSummary.id);
        setCaseSummary({
          ...refreshed.case,
          schemes: caseSummary.schemes,
        });
        setCaseStatus(refreshed.case.status);
        setPendingLender(null);
        setView("timeline");
        return;
      } catch {
        // Fall through to optimistic update if getCase unavailable
      }
    }
    setPendingLender(null);
    setView("timeline");
  }, [api, caseSummary]);

  const handleToggleOffline = async () => {
    const nextOffline = !offlineSimulated;
    setOfflineSimulated(nextOffline);
    if (!nextOffline && (sync.pendingCount > 0 || sync.failedCount > 0)) {
      const res = await sync.retry();
      if (res.sent > 0 && pendingLender) {
        await refreshCaseAfterSync();
      }
    }
  };

  const handleStartAssisted = async (session: AssistedSessionState) => {
    setAssistedSession(session);
    saveAssistedSession(session);

    if (offlineSimulated || !sync.online) {
      await sync.enqueue(
        "/api/assist/start",
        "POST",
        {
          helperId: session.helperId,
          centreCode: session.centreCode,
          userConsentConfirmed: true,
          lang,
        },
        await getAuthHeaders(),
        { autoFlush: false }
      );
      return;
    }

    if (api.startAssist) {
      try {
        const serverSession = await api.startAssist({
          helperId: session.helperId,
          centreCode: session.centreCode,
          lang,
        });
        setAssistedSession(serverSession);
        saveAssistedSession(serverSession);
      } catch {
        // Keep local assisted indicator active even if network fails transiently
      }
    }
  };

  const handleEndAssisted = async () => {
    const prev = assistedSession;
    setAssistedSession(null);
    saveAssistedSession(null);
    if (!prev) return;
    if (api.endAssist) {
      try {
        await api.endAssist({
          helperId: prev.helperId,
          caseId: caseId ?? undefined,
        });
      } catch {
        // Non-blocking cleanup
      }
    }
  };

  const handleAuthenticate = (nextUserId: string) => {
    setUserId(nextUserId);
  };

  const handleConsentSubmit = async (scopes: ConsentScope[]) => {
    setErrorMessage(null);
    if (!effectiveUserId) {
      setErrorMessage(t(lang, "errors.unauthorized"));
      setView("welcome");
      return;
    }
    setIsProcessing(true);
    try {
      const res = await api.createConsent({
        userId: effectiveUserId,
        personaRef: selectedPersonaId,
        scopes,
        lang,
        helperId: assistedSession?.active ? assistedSession.helperId : null,
      });
      setConsent(res.consent);
      setCaseId(res.caseId);
      setCaseStatus("CONSENT_RECORDED");
      setView("say-it");
    } catch (err) {
      const msgKey =
        err instanceof UserApiError ? err.messageKey : "errors.generic";
      setErrorMessage(t(lang, msgKey));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSayItSubmit = async (query: string) => {
    if (!consent || !caseId) return;
    setUserQuery(query);
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      const res = await api.buildProfileAndExplain({
        caseId,
        consent,
        personaRef: selectedPersonaId,
        lang,
        userQuery: query,
        helperId: assistedSession?.active ? assistedSession.helperId : null,
        simulate: simulateMode,
      });
      setProfile(res.profile);
      setExplanation(res.explanation);
      setSchemes(res.schemes);
      setCaseSummary(res.caseSummary);
      setCaseStatus(res.caseSummary.status);
      setView("check-it");
    } catch (err) {
      const msgKey =
        err instanceof UserApiError ? err.messageKey : "errors.generic";
      setErrorMessage(t(lang, msgKey));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLangChange = async (nextLang: Lang) => {
    setLang(nextLang);
    void ensureAllLocales(nextLang);
    if (
      consent &&
      caseId &&
      userQuery &&
      (view === "check-it" || view === "result")
    ) {
      try {
        const res = await api.buildProfileAndExplain({
          caseId,
          consent,
          personaRef: selectedPersonaId,
          lang: nextLang,
          userQuery,
          helperId: assistedSession?.active ? assistedSession.helperId : null,
          simulate: simulateMode,
        });
        setProfile(res.profile);
        setExplanation(res.explanation);
        setSchemes(res.schemes);
        setCaseSummary(res.caseSummary);
        setCaseStatus(res.caseSummary.status);
      } catch {
        // Non-blocking fallback
      }
    }
  };

  const performReferralSubmit = useCallback(
    async (lenderRef: string) => {
      if (!caseSummary) return;

      if (offlineSimulated || !sync.online) {
        setPendingLender(lenderRef);
        await sync.enqueue(
          "/api/referrals",
          "POST",
          { caseId: caseSummary.id, lenderRef },
          await getAuthHeaders(),
          { autoFlush: false }
        );
        return;
      }

      setIsProcessing(true);
      setErrorMessage(null);
      try {
        const res = await api.submitReferral({ caseSummary, lenderRef });
        setCaseSummary(res.caseSummary);
        setCaseStatus(res.caseSummary.status);
        setPendingLender(null);
        setView("timeline");
      } catch (err) {
        if (err instanceof UserApiError && err.status >= 400 && err.status < 500) {
          setErrorMessage(t(lang, err.messageKey));
          return;
        }
        // F3: queue offline automatically when network drops
        setPendingLender(lenderRef);
        await sync.enqueue(
          "/api/referrals",
          "POST",
          { caseId: caseSummary.id, lenderRef },
          await getAuthHeaders()
        );
      } finally {
        setIsProcessing(false);
      }
    },
    [api, caseSummary, lang, offlineSimulated, sync]
  );

  const handleRetrySync = async () => {
    setOfflineSimulated(false);
    if (sync.pendingCount > 0 || sync.failedCount > 0) {
      const res = await sync.retry();
      if (res.sent > 0 && pendingLender) {
        await refreshCaseAfterSync();
        return;
      }
    }
    if (pendingLender) {
      await performReferralSubmit(pendingLender);
    }
  };

  const handleConfirmWithdraw = async () => {
    setWithdrawModalOpen(false);
    if (consent) {
      try {
        await api.withdrawConsent({ consentId: consent.id, caseId });
      } catch {
        // Clear local state regardless so user safety is guaranteed
      }
    }
    setConsent(null);
    setCaseId(null);
    setCaseStatus("WITHDRAWN");
    setProfile(null);
    setExplanation(null);
    setSchemes([]);
    setCaseSummary(null);
    setUserQuery("");
    setPendingLender(null);
    setView("withdrawn");
  };

  const handleStartFresh = () => {
    setUserId(auth?.user?.uid ?? null);
    setConsent(null);
    setCaseId(null);
    setCaseStatus("SUBMITTED");
    setProfile(null);
    setExplanation(null);
    setSchemes([]);
    setCaseSummary(null);
    setUserQuery("");
    setErrorMessage(null);
    setView("welcome");
  };

  const effectiveSyncStatus: SyncStatus = offlineSimulated
    ? "saved-offline"
    : !sync.online && sync.pendingCount > 0
      ? "saved-offline"
      : sync.status;

  return (
    <AppShell
      lang={lang}
      onLangChange={handleLangChange}
      syncStatus={effectiveSyncStatus}
      onRetrySync={handleRetrySync}
      isOfflineSimulated={offlineSimulated}
      onToggleOffline={handleToggleOffline}
      assistedSession={assistedSession}
      onEndAssistedSession={handleEndAssisted}
      hasActiveConsent={Boolean(consent && consent.status === "ACTIVE")}
      onRequestWithdraw={() => setWithdrawModalOpen(true)}
      activeRoute="home"
    >
      {errorMessage && (
        <div className="mb-4">
          <FriendlyErrorBanner
            lang={lang}
            message={errorMessage}
            onRetry={pendingLender ? handleRetrySync : () => setErrorMessage(null)}
          />
        </div>
      )}

      {view === "welcome" && (
        <WelcomeScreen
          lang={lang}
          onLangChange={handleLangChange}
          selectedPersonaId={selectedPersonaId}
          onSelectPersona={setSelectedPersonaId}
          simulateMode={simulateMode}
          onSimulateModeChange={setSimulateMode}
          authenticatedUserId={effectiveUserId}
          onAuthenticate={handleAuthenticate}
          assistedSession={assistedSession}
          onStartAssisted={handleStartAssisted}
          onContinue={() => setView("consent")}
        />
      )}

      {view === "consent" && (
        <ConsentScreen
          lang={lang}
          assistedActive={Boolean(assistedSession?.active)}
          isSubmitting={isProcessing}
          onConsentSubmit={handleConsentSubmit}
        />
      )}

      {view === "say-it" && (
        <SayItScreen
          lang={lang}
          initialQuery={userQuery}
          isProcessing={isProcessing}
          simulateMode={simulateMode}
          onSimulateModeChange={setSimulateMode}
          onSubmitQuery={handleSayItSubmit}
        />
      )}

      {view === "check-it" && profile && explanation && (
        <CheckItScreen
          lang={lang}
          userQuery={userQuery}
          profile={profile}
          explanation={explanation}
          onSeeResult={() => setView("result")}
          onBackToSayIt={() => setView("say-it")}
        />
      )}

      {view === "result" && profile && explanation && (
        <ResultScreen
          lang={lang}
          caseId={caseId}
          caseStatus={caseStatus}
          profile={profile}
          explanation={explanation}
          schemes={schemes}
          isSubmittingReferral={isProcessing}
          onSendForOfficerReview={performReferralSubmit}
        />
      )}

      {view === "timeline" && (
        <TimelineView
          lang={lang}
          caseSummary={caseSummary}
          onStartFresh={handleStartFresh}
        />
      )}

      {view === "withdrawn" && (
        <WithdrawnConfirmationCard lang={lang} onStartFresh={handleStartFresh} />
      )}

      <span className="sr-only" aria-hidden="true">
        {getStatusLabel(lang, caseStatus)}
      </span>

      {withdrawModalOpen && (
        <WithdrawConsentModal
          lang={lang}
          open={withdrawModalOpen}
          onConfirm={handleConfirmWithdraw}
          onCancel={() => setWithdrawModalOpen(false)}
        />
      )}
    </AppShell>
  );
}
