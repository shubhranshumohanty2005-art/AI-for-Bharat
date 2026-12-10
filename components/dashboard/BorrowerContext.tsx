"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type {
  CaseSummary,
  CashflowProfile,
  Consent,
  ConsentScope,
  Explanation,
  Lang,
  SchemeMatch,
  SyncStatus,
} from "@/lib/contracts";
import {
  clearBorrowerSession,
  loadBorrowerSession,
  saveBorrowerSession,
  type BorrowerProfileSession,
} from "@/lib/api/borrowerSession";
import {
  getUserAuthHeaders,
  loadAssistedSession,
  realUserClient,
  saveAssistedSession,
  setActiveDemoUserId,
  UserApiError,
  type AssistedSessionState,
} from "@/lib/api/userClient";
import { useSyncStatus } from "@/lib/offline/useSyncStatus";
import { t } from "@/lib/i18n";

export interface BorrowerContextValue {
  ready: boolean;
  session: BorrowerProfileSession | null;
  lang: Lang;
  setLang: (lang: Lang) => void;
  assistedSession: AssistedSessionState | null;
  cases: CaseSummary[];
  activeCase: CaseSummary | null;
  activeConsent: Consent | null;
  consentHistory: Consent[];
  profile: CashflowProfile | null;
  explanation: Explanation | null;
  schemes: SchemeMatch[];
  syncStatus: SyncStatus;
  offlineSimulated: boolean;
  toggleOfflineSimulation: () => void;
  retrySync: () => Promise<void>;
  busy: boolean;
  error: string | null;
  clearError: () => void;
  notifications: Array<{ id: string; text: string; time: string }>;
  grantConsent: (scopes: ConsentScope[], query?: string) => Promise<Consent | null>;
  withdrawActiveConsent: () => Promise<void>;
  runAssessment: (query?: string) => Promise<void>;
  askAiExplainer: (question: string) => Promise<Explanation | null>;
  submitReferral: (lenderRef: string) => Promise<boolean>;
  startAssisted: (helperId: string, centreCode: string) => Promise<void>;
  endAssisted: () => Promise<void>;
  updateSessionSettings: (
    patch: Partial<
      Pick<
        BorrowerProfileSession,
        "fullName" | "personaRef" | "userCategory" | "simulateMode" | "speechRate" | "notificationsEnabled" | "highContrastText"
      >
    >
  ) => void;
  refreshCases: () => Promise<void>;
  logout: () => void;
}

const BorrowerContext = createContext<BorrowerContextValue | null>(null);

export function BorrowerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<BorrowerProfileSession | null>(null);
  const [assistedSession, setAssistedSession] =
    useState<AssistedSessionState | null>(null);
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [activeCase, setActiveCase] = useState<CaseSummary | null>(null);
  const [activeConsent, setActiveConsent] = useState<Consent | null>(null);
  const [consentHistory, setConsentHistory] = useState<Consent[]>([]);
  const [profile, setProfile] = useState<CashflowProfile | null>(null);
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [schemes, setSchemes] = useState<SchemeMatch[]>([]);
  const [offlineSimulated, setOfflineSimulated] = useState(false);
  const [pendingReferral, setPendingReferral] = useState<{
    caseId: string;
    lenderRef: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sync = useSyncStatus();
  const lang: Lang = session?.preferredLang ?? "en";

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore SW errors in restricted environments
      });
    }
  }, []);

  const hydrateFromCases = useCallback(async (userId: string) => {
    setActiveDemoUserId(userId);
    try {
      const list = await realUserClient.listCases();
      setCases(list);
      const latest = list[0] ?? null;
      setActiveCase(latest);
      if (latest) {
        setProfile(latest.profile ?? null);
        setExplanation(latest.explanation ?? null);
        setSchemes(latest.schemes ?? []);
        if (latest.consentId) {
          const detail = await realUserClient.getCase?.(latest.id);
          if (detail?.consent) {
            setActiveConsent(
              detail.consent.status === "ACTIVE" ? detail.consent : null
            );
            setConsentHistory((prev) => {
              const filtered = prev.filter((c) => c.id !== detail.consent?.id);
              return [detail.consent!, ...filtered];
            });
          }
        }
      }
    } catch {
      // Keep current state if offline
    }
  }, []);

  useEffect(() => {
    const saved = loadBorrowerSession();
    if (!saved) {
      setReady(true);
      router.replace("/login");
      return;
    }
    setSession(saved);
    setAssistedSession(loadAssistedSession());
    void hydrateFromCases(saved.userId).finally(() => setReady(true));
  }, [hydrateFromCases, router]);

  const setLang = useCallback((nextLang: Lang) => {
    setSession((prev) => {
      if (!prev) return prev;
      return saveBorrowerSession({ ...prev, preferredLang: nextLang });
    });
  }, []);

  const refreshCases = useCallback(async () => {
    if (!session) return;
    await hydrateFromCases(session.userId);
  }, [hydrateFromCases, session]);

  const grantConsent = useCallback(
    async (
      scopes: ConsentScope[],
      query?: string
    ): Promise<Consent | null> => {
      if (!session) return null;
      setBusy(true);
      setError(null);
      try {
        const res = await realUserClient.createConsent({
          userId: session.userId,
          personaRef: session.personaRef,
          scopes,
          lang: session.preferredLang,
          helperId: assistedSession?.active ? assistedSession.helperId : null,
          userQuery: query,
        });
        setActiveConsent(res.consent);
        setConsentHistory((prev) => [res.consent, ...prev.filter((c) => c.id !== res.consent.id)]);
        await hydrateFromCases(session.userId);
        return res.consent;
      } catch (err) {
        const msg =
          err instanceof UserApiError
            ? t(lang, err.messageKey)
            : t(lang, "errors.generic");
        setError(msg);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [assistedSession, hydrateFromCases, lang, session]
  );

  const withdrawActiveConsent = useCallback(async () => {
    if (!activeConsent || !session) return;
    setBusy(true);
    setError(null);
    try {
      await realUserClient.withdrawConsent({
        consentId: activeConsent.id,
        caseId: activeCase?.id ?? null,
      });
      const withdrawnCopy: Consent = {
        ...activeConsent,
        status: "WITHDRAWN",
        withdrawnAt: new Date().toISOString(),
      };
      setConsentHistory((prev) => [
        withdrawnCopy,
        ...prev.filter((c) => c.id !== withdrawnCopy.id),
      ]);
      setActiveConsent(null);
      setProfile(null);
      setExplanation(null);
      setSchemes([]);
      await hydrateFromCases(session.userId);
    } catch (err) {
      setError(
        err instanceof UserApiError
          ? t(lang, err.messageKey)
          : t(lang, "errors.generic")
      );
    } finally {
      setBusy(false);
    }
  }, [activeCase?.id, activeConsent, hydrateFromCases, lang, session]);

  const runAssessment = useCallback(
    async (queryOverride?: string) => {
      if (!session) return;
      if (!activeConsent || activeConsent.status !== "ACTIVE" || !activeCase) {
        setError(t(lang, "errors.consent_required"));
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const result = await realUserClient.buildProfileAndExplain({
          caseId: activeCase.id,
          consent: activeConsent,
          personaRef: session.personaRef,
          lang: session.preferredLang,
          userQuery:
            queryOverride?.trim() ||
            activeCase.userQuery ||
            "Why do I have no CIBIL score or low readiness?",
          helperId: assistedSession?.active ? assistedSession.helperId : null,
          simulate: session.simulateMode,
        });
        setProfile(result.profile);
        setExplanation(result.explanation);
        setSchemes(result.schemes);
        setActiveCase(result.caseSummary);
        await hydrateFromCases(session.userId);
      } catch (err) {
        setError(
          err instanceof UserApiError
            ? t(lang, err.messageKey)
            : t(lang, "errors.generic")
        );
      } finally {
        setBusy(false);
      }
    },
    [activeCase, activeConsent, assistedSession, hydrateFromCases, lang, session]
  );

  const askAiExplainer = useCallback(
    async (question: string): Promise<Explanation | null> => {
      if (!session) return null;
      if (!activeConsent || activeConsent.status !== "ACTIVE" || !activeCase) {
        setError(t(lang, "errors.consent_required"));
        return null;
      }
      setBusy(true);
      setError(null);
      try {
        const result = await realUserClient.buildProfileAndExplain({
          caseId: activeCase.id,
          consent: activeConsent,
          personaRef: session.personaRef,
          lang: session.preferredLang,
          userQuery: question,
          helperId: assistedSession?.active ? assistedSession.helperId : null,
          simulate: session.simulateMode,
        });
        setProfile(result.profile);
        setExplanation(result.explanation);
        setSchemes(result.schemes);
        setActiveCase(result.caseSummary);
        await hydrateFromCases(session.userId);
        return result.explanation;
      } catch (err) {
        setError(
          err instanceof UserApiError
            ? t(lang, err.messageKey)
            : t(lang, "errors.generic")
        );
        return null;
      } finally {
        setBusy(false);
      }
    },
    [activeCase, activeConsent, assistedSession, hydrateFromCases, lang, session]
  );

  const submitReferral = useCallback(
    async (lenderRef: string): Promise<boolean> => {
      if (!session || !activeCase) return false;
      if (offlineSimulated || !sync.online) {
        setPendingReferral({ caseId: activeCase.id, lenderRef });
        await sync.enqueue(
          "/api/referrals",
          "POST",
          { caseId: activeCase.id, lenderRef },
          getUserAuthHeaders(session.userId),
          { autoFlush: false }
        );
        return true;
      }
      setBusy(true);
      setError(null);
      try {
        const res = await realUserClient.submitReferral({
          caseSummary: activeCase,
          lenderRef,
        });
        setActiveCase(res.caseSummary);
        await hydrateFromCases(session.userId);
        return true;
      } catch (err) {
        if (err instanceof UserApiError && err.status >= 400 && err.status < 500) {
          setError(t(lang, err.messageKey));
          return false;
        }
        setPendingReferral({ caseId: activeCase.id, lenderRef });
        await sync.enqueue(
          "/api/referrals",
          "POST",
          { caseId: activeCase.id, lenderRef },
          getUserAuthHeaders(session.userId),
          { autoFlush: false }
        );
        return true;
      } finally {
        setBusy(false);
      }
    },
    [activeCase, hydrateFromCases, lang, offlineSimulated, session, sync]
  );

  const retrySync = useCallback(async () => {
    setOfflineSimulated(false);
    const res = await sync.retry();
    if ((res.sent > 0 || pendingReferral) && session) {
      setPendingReferral(null);
      await hydrateFromCases(session.userId);
    }
  }, [hydrateFromCases, pendingReferral, session, sync]);

  const toggleOfflineSimulation = useCallback(() => {
    if (offlineSimulated) {
      void retrySync();
    } else {
      setOfflineSimulated(true);
    }
  }, [offlineSimulated, retrySync]);

  const startAssisted = useCallback(
    async (helperId: string, centreCode: string) => {
      if (!session) return;
      const next: AssistedSessionState = {
        active: true,
        helperId: helperId.trim(),
        centreCode: centreCode.trim(),
        startedAt: new Date().toISOString(),
      };
      setAssistedSession(next);
      saveAssistedSession(next);
      await realUserClient.startAssist?.({
        helperId: next.helperId,
        centreCode: next.centreCode,
        lang: session.preferredLang,
      });
    },
    [session]
  );

  const endAssisted = useCallback(async () => {
    if (assistedSession?.helperId) {
      await realUserClient.endAssist?.({
        helperId: assistedSession.helperId,
        caseId: activeCase?.id,
      });
    }
    setAssistedSession(null);
    saveAssistedSession(null);
  }, [activeCase?.id, assistedSession]);

  const updateSessionSettings = useCallback(
    (
      patch: Partial<
        Pick<
          BorrowerProfileSession,
          | "fullName"
          | "personaRef"
          | "userCategory"
          | "simulateMode"
          | "speechRate"
          | "notificationsEnabled"
          | "highContrastText"
        >
      >
    ) => {
      setSession((prev) => {
        if (!prev) return prev;
        const next = saveBorrowerSession({ ...prev, ...patch });
        if (patch.personaRef && patch.personaRef !== prev.personaRef) {
          void hydrateFromCases(next.userId);
        }
        return next;
      });
    },
    [hydrateFromCases]
  );

  const logout = useCallback(() => {
    clearBorrowerSession();
    saveAssistedSession(null);
    setSession(null);
    router.push("/login");
  }, [router]);

  const effectiveSyncStatus: SyncStatus = offlineSimulated
    ? "saved-offline"
    : !sync.online && sync.pendingCount > 0
      ? "saved-offline"
      : sync.status;

  const notifications = useMemo(() => {
    const items: Array<{ id: string; text: string; time: string }> = [];
    if (activeCase) {
      items.push({
        id: `case-${activeCase.id}`,
        text: `Case status: ${t(lang, `statuses.${activeCase.status}`)}`,
        time: new Date(activeCase.updatedAt).toLocaleTimeString(),
      });
    }
    if (offlineSimulated || sync.pendingCount > 0) {
      items.push({
        id: "sync-pending",
        text: t(lang, "sync.saved-offline"),
        time: "Now",
      });
    }
    return items;
  }, [activeCase, lang, offlineSimulated, sync.pendingCount]);

  const value: BorrowerContextValue = {
    ready,
    session,
    lang,
    setLang,
    assistedSession,
    cases,
    activeCase,
    activeConsent,
    consentHistory,
    profile,
    explanation,
    schemes,
    syncStatus: effectiveSyncStatus,
    offlineSimulated,
    toggleOfflineSimulation,
    retrySync,
    busy,
    error,
    clearError: () => setError(null),
    notifications,
    grantConsent,
    withdrawActiveConsent,
    runAssessment,
    askAiExplainer,
    submitReferral,
    startAssisted,
    endAssisted,
    updateSessionSettings,
    refreshCases,
    logout,
  };

  return (
    <BorrowerContext.Provider value={value}>
      {children}
    </BorrowerContext.Provider>
  );
}

export function useBorrower(): BorrowerContextValue {
  const ctx = useContext(BorrowerContext);
  if (!ctx) {
    throw new Error("useBorrower must be used inside BorrowerProvider");
  }
  return ctx;
}
