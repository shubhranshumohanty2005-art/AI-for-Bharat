"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  SimulateFailureMode,
  SyncStatus,
} from "@/lib/contracts";
import {
  categoryToPersonaRef,
  loadSavedLang,
  savePreferredLang,
  type BorrowerCategory,
} from "@/lib/api/borrowerSession";
import {
  getAuthHeaders,
  loadAssistedSession,
  realUserClient,
  saveAssistedSession,
  UserApiError,
  type AssistedSessionState,
} from "@/lib/api/userClient";
import { useAuth } from "@/components/auth/AuthProvider";
import { useSyncStatus } from "@/lib/offline/useSyncStatus";
import { t } from "@/lib/i18n";
import { useLocaleLoaded } from "@/lib/i18n/useLocale";

export interface BorrowerSessionView {
  userId: string;
  fullName: string;
  mobile: string;
  preferredLang: Lang;
  userCategory: BorrowerCategory;
  personaRef: string;
  authMode: "firebase";
  simulateMode: SimulateFailureMode;
  speechRate: 0.8 | 1.0 | 1.2;
  notificationsEnabled: boolean;
  highContrastText: boolean;
  loggedInAt: string;
}

interface BorrowerLocalPrefs {
  fullName?: string;
  preferredLang?: Lang;
  personaRef?: string;
  userCategory?: BorrowerCategory;
  simulateMode: SimulateFailureMode;
  speechRate: 0.8 | 1.0 | 1.2;
  notificationsEnabled: boolean;
  highContrastText: boolean;
}

const DEFAULT_LOCAL_PREFS: BorrowerLocalPrefs = {
  simulateMode: "none",
  speechRate: 1.0,
  notificationsEnabled: true,
  highContrastText: false,
};

function prefsStorageKey(userId: string): string {
  return `creditsetu_borrower_ui_prefs_v1_${userId}`;
}

function loadLocalPrefs(userId: string): BorrowerLocalPrefs {
  if (typeof window === "undefined") return DEFAULT_LOCAL_PREFS;
  try {
    const raw = window.localStorage.getItem(prefsStorageKey(userId));
    if (!raw) return DEFAULT_LOCAL_PREFS;
    const parsed = JSON.parse(raw) as Partial<BorrowerLocalPrefs>;
    return {
      ...DEFAULT_LOCAL_PREFS,
      ...parsed,
    };
  } catch {
    return DEFAULT_LOCAL_PREFS;
  }
}

function saveLocalPrefs(userId: string, prefs: BorrowerLocalPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(prefsStorageKey(userId), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeCategory(raw: string | null | undefined): BorrowerCategory {
  switch (raw) {
    case "farmer":
    case "student":
    case "vendor":
    case "gig_worker":
    case "shg_member":
    case "other":
      return raw;
    default:
      return "gig_worker";
  }
}

function normalizeLang(raw: string | null | undefined): Lang | undefined {
  if (raw === "en" || raw === "hi" || raw === "or") return raw;
  return undefined;
}

export interface BorrowerContextValue {
  ready: boolean;
  session: BorrowerSessionView | null;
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
  busy: boolean;
  casesLoading: boolean;
  casesError: string | null;
  error: string | null;
  clearError: () => void;
  clearCasesError: () => void;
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
        BorrowerSessionView,
        | "fullName"
        | "preferredLang"
        | "personaRef"
        | "userCategory"
        | "simulateMode"
        | "speechRate"
        | "notificationsEnabled"
        | "highContrastText"
      >
    >
  ) => void;
  refreshCases: () => Promise<void>;
  logout: () => Promise<void>;
}

export interface BorrowerSyncContextValue {
  syncStatus: SyncStatus;
  pendingCount: number;
  failedCount: number;
  online: boolean;
  offlineSimulated: boolean;
  toggleOfflineSimulation: () => void;
  retrySync: () => Promise<void>;
  notifications: Array<{ id: string; text: string; time: string }>;
}

const BorrowerContext = createContext<BorrowerContextValue | null>(null);
const BorrowerSyncContext = createContext<BorrowerSyncContextValue | null>(null);

export function BorrowerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const auth = useAuth();
  const [ready, setReady] = useState(false);
  const [localPrefs, setLocalPrefs] = useState<BorrowerLocalPrefs>(DEFAULT_LOCAL_PREFS);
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
  const [busy, setBusy] = useState(false);
  const [casesLoading, setCasesLoading] = useState(false);
  const [casesError, setCasesError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sync = useSyncStatus();
  const syncRef = useRef(sync);
  syncRef.current = sync;
  const offlineSimulatedRef = useRef(offlineSimulated);
  offlineSimulatedRef.current = offlineSimulated;
  const pendingReferralRef = useRef<{ caseId: string; lenderRef: string } | null>(null);
  const fallbackLoggedInAtRef = useRef<string | null>(null);
  const hydratedUidRef = useRef<string | null>(null);

  const session: BorrowerSessionView | null = useMemo(() => {
    if (!auth.user) return null;
    if (!fallbackLoggedInAtRef.current) {
      fallbackLoggedInAtRef.current = new Date().toISOString();
    }
    const category = normalizeCategory(
      localPrefs.userCategory ?? auth.profile?.userCategory
    );
    const preferredLang =
      localPrefs.preferredLang ??
      normalizeLang(auth.profile?.preferredLang) ??
      loadSavedLang();
    const personaRef =
      localPrefs.personaRef ??
      auth.profile?.personaRef ??
      categoryToPersonaRef(category);
    const fullName =
      localPrefs.fullName ??
      auth.profile?.fullName ??
      auth.user.displayName ??
      auth.user.email?.split("@")[0] ??
      "Borrower";

    return {
      userId: auth.user.uid,
      fullName,
      mobile: auth.profile?.mobile ?? "",
      preferredLang,
      userCategory: category,
      personaRef,
      authMode: "firebase",
      simulateMode: localPrefs.simulateMode,
      speechRate: localPrefs.speechRate,
      notificationsEnabled: localPrefs.notificationsEnabled,
      highContrastText: localPrefs.highContrastText,
      loggedInAt: auth.profile?.updatedAt ?? fallbackLoggedInAtRef.current,
    };
  }, [auth.profile, auth.user, localPrefs]);

  const lang: Lang = session?.preferredLang ?? "en";
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  useLocaleLoaded(lang);

  const hydrateFromCases = useCallback(async () => {
    setCasesLoading(true);
    setCasesError(null);
    try {
      const list = await realUserClient.listCases();
      setCases(list);
      const latest = list[0] ?? null;
      setActiveCase(latest);
      if (latest) {
        setProfile(latest.profile ?? null);
        setExplanation(latest.explanation ?? null);
        setSchemes(latest.schemes ?? []);
        if (latest.id && realUserClient.getCase) {
          const detail = await realUserClient.getCase(latest.id);
          if (detail?.case) {
            setActiveCase({
              ...detail.case,
              schemes: detail.case.schemes ?? latest.schemes ?? [],
            });
            setProfile(detail.case.profile ?? latest.profile ?? null);
            setExplanation(detail.case.explanation ?? latest.explanation ?? null);
          }
          if (detail?.consent) {
            setActiveConsent(
              detail.consent.status === "ACTIVE" ? detail.consent : null
            );
            setConsentHistory((prev) => {
              const filtered = prev.filter((c) => c.id !== detail.consent?.id);
              return [detail.consent!, ...filtered];
            });
          } else if (!latest.consentId) {
            setActiveConsent(null);
          }
        }
      } else {
        setActiveConsent(null);
        setProfile(null);
        setExplanation(null);
        setSchemes([]);
      }
    } catch (err) {
      if (typeof navigator === "undefined" || navigator.onLine) {
        const activeLang = langRef.current;
        const msg =
          err instanceof UserApiError
            ? t(activeLang, err.messageKey)
            : err instanceof Error
              ? err.message
              : t(activeLang, "errors.generic");
        setCasesError(msg);
      }
    } finally {
      setCasesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth.loading) {
      setReady(false);
      return;
    }

    if (!auth.user) {
      hydratedUidRef.current = null;
      setCases([]);
      setActiveCase(null);
      setActiveConsent(null);
      setProfile(null);
      setExplanation(null);
      setSchemes([]);
      setReady(true);
      router.replace("/login");
      return;
    }

    const effectiveRole = auth.role ?? auth.profile?.role ?? "user";
    if (effectiveRole !== "user") {
      hydratedUidRef.current = null;
      setCases([]);
      setActiveCase(null);
      setActiveConsent(null);
      setProfile(null);
      setExplanation(null);
      setSchemes([]);
      setReady(true);
      return;
    }

    if (hydratedUidRef.current === auth.user.uid) {
      return;
    }
    hydratedUidRef.current = auth.user.uid;

    const prefs = loadLocalPrefs(auth.user.uid);
    setLocalPrefs(prefs);
    setAssistedSession(loadAssistedSession());
    void hydrateFromCases().finally(() => setReady(true));
  }, [auth.loading, auth.profile?.role, auth.role, auth.user, hydrateFromCases, router]);

  const syncProfileToServer = useCallback(
    async (patch: {
      fullName?: string;
      preferredLang?: Lang;
      personaRef?: string;
      userCategory?: BorrowerCategory;
    }) => {
      try {
        const headers = await getAuthHeaders();
        if (!headers.Authorization) return;
        const res = await fetch("/api/auth/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...headers,
          },
          body: JSON.stringify(patch),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      } catch (err) {
        if (typeof navigator === "undefined" || navigator.onLine) {
          setError(
            err instanceof Error
              ? `Could not sync profile settings (${err.message}).`
              : t(langRef.current, "errors.generic")
          );
        }
      }
    },
    []
  );

  const setLang = useCallback(
    (nextLang: Lang) => {
      if (!auth.user) return;
      const uid = auth.user.uid;
      savePreferredLang(nextLang);
      setLocalPrefs((prev) => {
        const next: BorrowerLocalPrefs = { ...prev, preferredLang: nextLang };
        saveLocalPrefs(uid, next);
        return next;
      });
      void syncProfileToServer({ preferredLang: nextLang });
    },
    [auth.user, syncProfileToServer]
  );

  const refreshCases = useCallback(async () => {
    if (!auth.user) return;
    await hydrateFromCases();
  }, [auth.user, hydrateFromCases]);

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
        setConsentHistory((prev) => [
          res.consent,
          ...prev.filter((c) => c.id !== res.consent.id),
        ]);
        await hydrateFromCases();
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
      await hydrateFromCases();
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
        await hydrateFromCases();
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
        await hydrateFromCases();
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
      const currentSync = syncRef.current;
      if (offlineSimulatedRef.current || !currentSync.online) {
        pendingReferralRef.current = { caseId: activeCase.id, lenderRef };
        await currentSync.enqueue(
          "/api/referrals",
          "POST",
          { caseId: activeCase.id, lenderRef },
          await getAuthHeaders(),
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
        await hydrateFromCases();
        return true;
      } catch (err) {
        if (err instanceof UserApiError && err.status >= 400 && err.status < 500) {
          setError(t(langRef.current, err.messageKey));
          return false;
        }
        pendingReferralRef.current = { caseId: activeCase.id, lenderRef };
        await currentSync.enqueue(
          "/api/referrals",
          "POST",
          { caseId: activeCase.id, lenderRef },
          await getAuthHeaders(),
          { autoFlush: false }
        );
        return true;
      } finally {
        setBusy(false);
      }
    },
    [activeCase, hydrateFromCases, session]
  );

  const retrySync = useCallback(async () => {
    setOfflineSimulated(false);
    const res = await syncRef.current.retry();
    if ((res.sent > 0 || pendingReferralRef.current) && session) {
      pendingReferralRef.current = null;
      await hydrateFromCases();
    }
  }, [hydrateFromCases, session]);

  const toggleOfflineSimulation = useCallback(() => {
    if (offlineSimulatedRef.current) {
      void retrySync();
    } else {
      setOfflineSimulated(true);
    }
  }, [retrySync]);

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
          BorrowerSessionView,
          | "fullName"
          | "preferredLang"
          | "personaRef"
          | "userCategory"
          | "simulateMode"
          | "speechRate"
          | "notificationsEnabled"
          | "highContrastText"
        >
      >
    ) => {
      if (!auth.user) return;
      const uid = auth.user.uid;
      const prevPersonaRef = session?.personaRef;
      if (patch.preferredLang) {
        savePreferredLang(patch.preferredLang);
      }

      setLocalPrefs((prev) => {
        const next: BorrowerLocalPrefs = { ...prev, ...patch };
        saveLocalPrefs(uid, next);
        return next;
      });

      const serverPatch: {
        fullName?: string;
        preferredLang?: Lang;
        personaRef?: string;
        userCategory?: BorrowerCategory;
      } = {};
      if (patch.fullName !== undefined) serverPatch.fullName = patch.fullName;
      if (patch.preferredLang !== undefined) serverPatch.preferredLang = patch.preferredLang;
      if (patch.personaRef !== undefined) serverPatch.personaRef = patch.personaRef;
      if (patch.userCategory !== undefined) serverPatch.userCategory = patch.userCategory;

      if (Object.keys(serverPatch).length > 0) {
        void syncProfileToServer(serverPatch);
      }
      if (patch.personaRef && patch.personaRef !== prevPersonaRef) {
        void hydrateFromCases();
      }
    },
    [auth.user, hydrateFromCases, session?.personaRef, syncProfileToServer]
  );

  const logout = useCallback(async () => {
    hydratedUidRef.current = null;
    saveAssistedSession(null);
    setAssistedSession(null);
    setCases([]);
    setActiveCase(null);
    setActiveConsent(null);
    setProfile(null);
    setExplanation(null);
    setSchemes([]);
    await auth.signOut();
    router.push("/login");
  }, [auth, router]);

  const clearError = useCallback(() => setError(null), []);
  const clearCasesError = useCallback(() => setCasesError(null), []);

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

  const value = useMemo<BorrowerContextValue>(
    () => ({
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
      busy,
      casesLoading,
      casesError,
      error,
      clearError,
      clearCasesError,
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
    }),
    [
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
      busy,
      casesLoading,
      casesError,
      error,
      clearError,
      clearCasesError,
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
    ]
  );

  const syncValue = useMemo<BorrowerSyncContextValue>(
    () => ({
      syncStatus: effectiveSyncStatus,
      pendingCount: sync.pendingCount,
      failedCount: sync.failedCount,
      online: sync.online,
      offlineSimulated,
      toggleOfflineSimulation,
      retrySync,
      notifications,
    }),
    [
      effectiveSyncStatus,
      sync.pendingCount,
      sync.failedCount,
      sync.online,
      offlineSimulated,
      toggleOfflineSimulation,
      retrySync,
      notifications,
    ]
  );

  return (
    <BorrowerContext.Provider value={value}>
      <BorrowerSyncContext.Provider value={syncValue}>
        {children}
      </BorrowerSyncContext.Provider>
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

export function useBorrowerSync(): BorrowerSyncContextValue {
  const ctx = useContext(BorrowerSyncContext);
  if (!ctx) {
    throw new Error("useBorrowerSync must be used inside BorrowerProvider");
  }
  return ctx;
}
