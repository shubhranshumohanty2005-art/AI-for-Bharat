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
import type { FirebaseError } from "firebase/app";
import type {
  AuthCredential,
  User,
  UserCredential,
} from "firebase/auth";
import type { Lang, Role } from "@/lib/contracts";
import {
  clearBorrowerUiSession,
  loadSavedLang,
  saveUiPreferences,
  type BorrowerCategory,
} from "@/lib/api/borrowerSession";

type FirebaseAuthModule = typeof import("firebase/auth");
type FirebaseClientModule = typeof import("@/lib/firebase/client");

let firebaseModulesPromise: Promise<{
  firebaseAuth: FirebaseAuthModule;
  client: FirebaseClientModule;
}> | null = null;

function loadFirebaseModules(): Promise<{
  firebaseAuth: FirebaseAuthModule;
  client: FirebaseClientModule;
}> {
  if (!firebaseModulesPromise) {
    firebaseModulesPromise = Promise.all([
      import("firebase/auth"),
      import("@/lib/firebase/client"),
    ]).then(([firebaseAuth, client]) => ({ firebaseAuth, client }));
  }
  return firebaseModulesPromise;
}

export interface UserProfile {
  id: string;
  role: Role;
  maskedRef: string;
  preferredLang: Lang;
  personaRef: string | null;
  fullName: string | null;
  mobile: string | null;
  userCategory: string | null;
  email: string | null;
  authProvider?: string;
  providers?: string[];
  emailVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  mobile: string;
  preferredLang: Lang;
  userCategory: BorrowerCategory | string;
  personaRef?: string | null;
}

export interface GoogleSignInOptions {
  preferredLang?: Lang;
  allowedRoles?: readonly Role[];
}

export interface GoogleSignInResult {
  user: User;
  role: Role;
  profile: UserProfile | null;
  isNewUser: boolean;
}

export interface PendingGoogleLink {
  email: string | null;
  credential: AuthCredential;
  signInMethods: string[];
}

export interface AuthContextValue {
  user: User | null;
  role: Role | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  needsProfileCompletion: boolean;
  pendingGoogleLink: PendingGoogleLink | null;
  clearPendingGoogleLink: () => void;
  googleRedirectResult: GoogleSignInResult | null;
  consumeGoogleRedirectResult: () => void;
  signIn: (email: string, password: string) => Promise<User>;
  signInWithGoogle: (
    options?: GoogleSignInOptions
  ) => Promise<GoogleSignInResult | null>;
  signUp: (input: SignUpInput) => Promise<User>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeRole(rawRole: unknown): Role {
  if (rawRole === "admin" || rawRole === "officer" || rawRole === "user") {
    return rawRole;
  }
  return "user";
}

async function fetchProfileWithToken(
  idToken: string
): Promise<UserProfile | null> {
  const res = await fetch("/api/auth/profile", {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as
    | { profile?: UserProfile }
    | UserProfile
    | null;
  if (!data) return null;
  if ("profile" in data && data.profile) {
    return data.profile;
  }
  if ("id" in data) {
    return data;
  }
  return null;
}

const REDIRECT_STORAGE_KEY = "creditsetu_google_redirect_ctx_v1";
export const AUTH_SESSION_HINT_KEY = "creditsetu_auth_hint_v1";

const PUBLIC_MARKETING_ROUTES = new Set(["/", "/timeline"]);
const profileCache = new Map<string, UserProfile>();

function isPublicMarketingPath(pathname: string): boolean {
  return PUBLIC_MARKETING_ROUTES.has(pathname);
}

function hasAuthSessionHint(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(AUTH_SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

function hasPendingGoogleRedirect(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(window.sessionStorage.getItem(REDIRECT_STORAGE_KEY));
  } catch {
    return false;
  }
}

function setAuthSessionHint(signedIn: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (signedIn) {
      window.localStorage.setItem(AUTH_SESSION_HINT_KEY, "1");
    } else {
      window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function isMobileOrInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|FBAN|FBAV|Instagram|Line|MicroMessenger|wv/i.test(
    navigator.userAgent
  );
}

function shouldFallbackToRedirect(errorCode: string): boolean {
  if (
    errorCode === "auth/popup-blocked" ||
    errorCode === "auth/cancelled-popup-request" ||
    errorCode === "auth/operation-not-supported-in-this-environment" ||
    errorCode === "auth/web-storage-unsupported"
  ) {
    return true;
  }
  if (
    isMobileOrInAppBrowser() &&
    errorCode !== "auth/popup-closed-by-user" &&
    errorCode !== "auth/account-exists-with-different-credential" &&
    errorCode !== "auth/unauthorized-domain" &&
    errorCode !== "auth/operation-not-allowed" &&
    errorCode !== "auth/user-disabled" &&
    errorCode !== "auth/network-request-failed" &&
    errorCode !== "auth/too-many-requests"
  ) {
    return true;
  }
  return false;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingGoogleLink, setPendingGoogleLink] =
    useState<PendingGoogleLink | null>(null);
  const [googleRedirectResult, setGoogleRedirectResult] =
    useState<GoogleSignInResult | null>(null);

  const mountedRef = useRef<boolean>(true);
  const signingUpRef = useRef<boolean>(false);
  const hydratedUidRef = useRef<string | null>(null);
  const inFlightTokenHydrateRef = useRef<{
    uid: string;
    promise: Promise<void>;
  } | null>(null);
  const inFlightProfileFetchUidRef = useRef<string | null>(null);
  const authUnsubRef = useRef<(() => void) | null>(null);
  const authInitStartedRef = useRef<boolean>(false);
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const pendingGoogleLinkRef = useRef<PendingGoogleLink | null>(null);
  pendingGoogleLinkRef.current = pendingGoogleLink;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const hydrateFromUser = useCallback(
    async (nextUser: User, fetchProfile: boolean): Promise<void> => {
      if (inFlightTokenHydrateRef.current?.uid === nextUser.uid) {
        await inFlightTokenHydrateRef.current.promise;
        return;
      }

      const tokenPromise = (async () => {
        const tokenResult = await nextUser.getIdTokenResult();
        if (!mountedRef.current) return;

        const resolvedRole = normalizeRole(tokenResult.claims?.role);
        setUser(nextUser);
        setRole(resolvedRole);

        const cachedProfile = profileCache.get(nextUser.uid);
        if (cachedProfile) {
          setProfile(cachedProfile);
        }

        // Unblock dashboard & route guards immediately once claims are resolved.
        setLoading(false);

        if (
          !fetchProfile ||
          signingUpRef.current ||
          inFlightProfileFetchUidRef.current === nextUser.uid
        ) {
          return;
        }

        hydratedUidRef.current = nextUser.uid;
        inFlightProfileFetchUidRef.current = nextUser.uid;

        void fetchProfileWithToken(tokenResult.token)
          .then((fetched) => {
            if (fetched) {
              profileCache.set(nextUser.uid, fetched);
              if (
                mountedRef.current &&
                hydratedUidRef.current === nextUser.uid
              ) {
                setProfile(fetched);
              }
            }
          })
          .catch(() => {
            // Non-fatal if offline or profile endpoint unreachable transiently
          })
          .finally(() => {
            if (inFlightProfileFetchUidRef.current === nextUser.uid) {
              inFlightProfileFetchUidRef.current = null;
            }
          });
      })();

      inFlightTokenHydrateRef.current = {
        uid: nextUser.uid,
        promise: tokenPromise,
      };
      try {
        await tokenPromise;
      } finally {
        if (inFlightTokenHydrateRef.current?.promise === tokenPromise) {
          inFlightTokenHydrateRef.current = null;
        }
      }
    },
    []
  );

  const finalizeGoogleCredential = useCallback(
    async (
      result: UserCredential,
      options?: GoogleSignInOptions
    ): Promise<GoogleSignInResult> => {
      const { firebaseAuth, client } = await loadFirebaseModules();
      const auth = client.getFirebaseAuth();
      const preferredLang: Lang = options?.preferredLang ?? loadSavedLang();
      const additionalInfo = firebaseAuth.getAdditionalUserInfo(result);
      const isNewUser = additionalInfo?.isNewUser === true;

      if (options?.allowedRoles && options.allowedRoles.length > 0) {
        await result.user.getIdToken(true);
        const initialTokenResult = await result.user.getIdTokenResult(false);
        const initialRole = normalizeRole(initialTokenResult.claims?.role);
        if (!options.allowedRoles.includes(initialRole)) {
          await firebaseAuth.signOut(auth);
          hydratedUidRef.current = null;
          inFlightTokenHydrateRef.current = null;
          inFlightProfileFetchUidRef.current = null;
          profileCache.delete(result.user.uid);
          setUser(null);
          setRole(null);
          setProfile(null);
          throw new Error(
            "Access denied: this account does not have an officer or admin role claim."
          );
        }
      }

      signingUpRef.current = true;
      try {
        const initialToken = await result.user.getIdToken();
        let resolvedProfile: UserProfile | null = null;

        if (!isNewUser) {
          resolvedProfile = await fetchProfileWithToken(initialToken).catch(
            () => null
          );
        }

        if (isNewUser || !resolvedProfile) {
          const res = await fetch("/api/auth/profile", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              Authorization: `Bearer ${initialToken}`,
            },
            body: JSON.stringify({
              fullName: result.user.displayName?.trim() || null,
              mobile: "",
              preferredLang,
              userCategory: null,
            }),
          });
          if (res.ok) {
            const body = (await res.json()) as
              | { profile?: UserProfile }
              | UserProfile;
            resolvedProfile =
              "profile" in body && body.profile
                ? body.profile
                : "id" in body
                  ? body
                  : null;
          }
        }

        // Force-refresh ID token after profile creation so custom role claim is present before redirect
        await result.user.getIdToken(true);
        const refreshedTokenResult = await result.user.getIdTokenResult(false);
        const finalRole = normalizeRole(
          refreshedTokenResult.claims?.role ?? resolvedProfile?.role
        );

        hydratedUidRef.current = result.user.uid;
        setAuthSessionHint(true);
        setUser(result.user);
        setRole(finalRole);
        if (resolvedProfile) {
          profileCache.set(result.user.uid, resolvedProfile);
          setProfile(resolvedProfile);
          saveUiPreferences({
            preferredLang: resolvedProfile.preferredLang ?? preferredLang,
            userCategory:
              (resolvedProfile.userCategory as BorrowerCategory | null) ??
              undefined,
            personaRef: resolvedProfile.personaRef ?? undefined,
          });
        } else {
          saveUiPreferences({ preferredLang });
        }

        setPendingGoogleLink(null);
        return {
          user: result.user,
          role: finalRole,
          profile: resolvedProfile,
          isNewUser,
        };
      } finally {
        signingUpRef.current = false;
      }
    },
    []
  );

  const ensureAuthSubscription = useCallback(async (): Promise<void> => {
    if (authUnsubRef.current || authInitStartedRef.current) return;
    authInitStartedRef.current = true;

    try {
      const { firebaseAuth, client } = await loadFirebaseModules();
      if (!mountedRef.current) return;
      if (!client.isFirebaseClientConfigured()) {
        setLoading(false);
        return;
      }

      const auth = client.getFirebaseAuth();

      if (hasPendingGoogleRedirect()) {
        void (async () => {
          let storedPreferredLang: Lang | undefined;
          let storedAllowedRoles: Role[] | undefined;
          if (typeof window !== "undefined") {
            try {
              const rawCtx = window.sessionStorage.getItem(REDIRECT_STORAGE_KEY);
              window.sessionStorage.removeItem(REDIRECT_STORAGE_KEY);
              if (rawCtx) {
                const parsed = JSON.parse(rawCtx) as {
                  preferredLang?: Lang;
                  allowedRoles?: Role[];
                };
                storedPreferredLang = parsed.preferredLang;
                storedAllowedRoles = parsed.allowedRoles;
              }
            } catch {
              // Ignore malformed redirect context
            }
          }

          try {
            const redirectResult = await firebaseAuth.getRedirectResult(auth);
            if (!mountedRef.current || !redirectResult?.user) return;
            const outcome = await finalizeGoogleCredential(redirectResult, {
              preferredLang: storedPreferredLang,
              allowedRoles: storedAllowedRoles,
            });
            if (mountedRef.current) {
              setGoogleRedirectResult(outcome);
            }
          } catch (err) {
            if (!mountedRef.current) return;
            const code = client.extractFirebaseErrorCode(err);
            if (code !== "auth/popup-closed-by-user") {
              setError(
                client.formatFirebaseAuthError(
                  err,
                  "Google sign-in could not be completed.",
                  loadSavedLang()
                )
              );
            }
          }
        })();
      }

      authUnsubRef.current = firebaseAuth.onIdTokenChanged(auth, (nextUser) => {
        if (!mountedRef.current) return;
        if (!nextUser) {
          setAuthSessionHint(false);
          hydratedUidRef.current = null;
          inFlightTokenHydrateRef.current = null;
          inFlightProfileFetchUidRef.current = null;
          setUser(null);
          setRole(null);
          setProfile(null);
          setLoading(false);
          return;
        }
        setAuthSessionHint(true);
        const needsProfileFetch = hydratedUidRef.current !== nextUser.uid;
        void hydrateFromUser(nextUser, needsProfileFetch).catch(() => {
          if (mountedRef.current) setLoading(false);
        });
      });
    } catch {
      authInitStartedRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  }, [finalizeGoogleCredential, hydrateFromUser]);

  useEffect(() => {
    const pathname =
      typeof window !== "undefined" ? window.location.pathname : "/";
    if (
      isPublicMarketingPath(pathname) &&
      !hasAuthSessionHint() &&
      !hasPendingGoogleRedirect()
    ) {
      setUser(null);
      setRole(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    void ensureAuthSubscription();

    return () => {
      authUnsubRef.current?.();
      authUnsubRef.current = null;
      authInitStartedRef.current = false;
    };
  }, [ensureAuthSubscription]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<User> => {
      setError(null);
      const activeLang = loadSavedLang();
      const { firebaseAuth, client } = await loadFirebaseModules();
      try {
        const auth = client.getFirebaseAuth();
        const trimmedEmail = email.trim();
        const cred = await firebaseAuth.signInWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );

        const pending = pendingGoogleLinkRef.current;
        if (
          pending?.credential &&
          (!pending.email ||
            pending.email.toLowerCase() === trimmedEmail.toLowerCase())
        ) {
          try {
            await firebaseAuth.linkWithCredential(cred.user, pending.credential);
            await cred.user.getIdToken(true);
            setPendingGoogleLink(null);
          } catch {
            setPendingGoogleLink(null);
          }
        }

        await ensureAuthSubscription();
        setAuthSessionHint(true);
        await hydrateFromUser(cred.user, true);
        return cred.user;
      } catch (err) {
        const message = client.formatFirebaseAuthError(
          err,
          "Sign-in failed.",
          activeLang
        );
        setError(message);
        throw new Error(message);
      }
    },
    [ensureAuthSubscription, hydrateFromUser]
  );

  const signInWithGoogle = useCallback(
    async (
      options?: GoogleSignInOptions
    ): Promise<GoogleSignInResult | null> => {
      setError(null);
      const activeLang: Lang = options?.preferredLang ?? loadSavedLang();
      const { firebaseAuth, client } = await loadFirebaseModules();
      const auth = client.getFirebaseAuth();
      const provider = client.getGoogleAuthProvider();

      let cred: UserCredential;
      try {
        cred = await firebaseAuth.signInWithPopup(auth, provider);
      } catch (err) {
        const code = client.extractFirebaseErrorCode(err);

        if (code === "auth/popup-closed-by-user") {
          return null;
        }

        if (shouldFallbackToRedirect(code)) {
          if (typeof window !== "undefined") {
            try {
              window.sessionStorage.setItem(
                REDIRECT_STORAGE_KEY,
                JSON.stringify({
                  preferredLang: activeLang,
                  allowedRoles: options?.allowedRoles ?? null,
                })
              );
            } catch {
              // Ignore storage quota issues
            }
          }
          await firebaseAuth.signInWithRedirect(auth, provider);
          return null;
        }

        if (code === "auth/account-exists-with-different-credential") {
          const credential =
            typeof err === "object" && err !== null && "code" in err
              ? firebaseAuth.GoogleAuthProvider.credentialFromError(
                  err as FirebaseError
                )
              : null;
          const customEmail =
            typeof (err as { customData?: { email?: unknown } })?.customData
              ?.email === "string"
              ? ((err as { customData?: { email?: string } }).customData
                  ?.email ?? null)
              : null;
          let signInMethods: string[] = [];
          if (customEmail) {
            signInMethods = await firebaseAuth
              .fetchSignInMethodsForEmail(auth, customEmail)
              .catch(() => []);
          }
          if (credential) {
            setPendingGoogleLink({
              email: customEmail,
              credential,
              signInMethods,
            });
          }
        }

        const message = client.formatFirebaseAuthError(
          err,
          "Google sign-in failed.",
          activeLang
        );
        setError(message);
        throw new Error(message);
      }

      try {
        await ensureAuthSubscription();
        return await finalizeGoogleCredential(cred, {
          ...options,
          preferredLang: activeLang,
        });
      } catch (err) {
        const message = client.formatFirebaseAuthError(
          err,
          "Google sign-in failed.",
          activeLang
        );
        setError(message);
        throw new Error(message);
      }
    },
    [ensureAuthSubscription, finalizeGoogleCredential]
  );

  const clearPendingGoogleLink = useCallback(() => {
    setPendingGoogleLink(null);
  }, []);

  const consumeGoogleRedirectResult = useCallback(() => {
    setGoogleRedirectResult(null);
  }, []);

  const signUp = useCallback(async (input: SignUpInput): Promise<User> => {
    setError(null);
    signingUpRef.current = true;
    const { firebaseAuth, client } = await loadFirebaseModules();
    try {
      const auth = client.getFirebaseAuth();
      const cred = await firebaseAuth.createUserWithEmailAndPassword(
        auth,
        input.email.trim(),
        input.password
      );
      const trimmedName = input.fullName.trim();
      if (trimmedName) {
        await firebaseAuth.updateProfile(cred.user, {
          displayName: trimmedName,
        });
      }

      const idToken = await cred.user.getIdToken();
      const res = await fetch("/api/auth/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fullName: trimmedName,
          mobile: input.mobile.replace(/\D/g, ""),
          preferredLang: input.preferredLang,
          userCategory: input.userCategory,
          personaRef: input.personaRef ?? null,
        }),
      });

      if (!res.ok) {
        let serverMsg = `Failed to create profile (HTTP ${res.status}).`;
        try {
          const errBody = (await res.json()) as {
            message?: string;
            message_key?: string;
            code?: string;
          };
          serverMsg = errBody.message ?? errBody.message_key ?? errBody.code ?? serverMsg;
        } catch {
          // Keep default error message
        }
        throw new Error(serverMsg);
      }

      const body = (await res.json()) as { profile?: UserProfile } | UserProfile;
      const createdProfile =
        "profile" in body && body.profile
          ? body.profile
          : "id" in body
            ? body
            : null;

      hydratedUidRef.current = cred.user.uid;
      setAuthSessionHint(true);
      setUser(cred.user);
      setRole(createdProfile?.role ?? "user");
      if (createdProfile) {
        profileCache.set(cred.user.uid, createdProfile);
      }
      setProfile(createdProfile);
      await ensureAuthSubscription();

      saveUiPreferences({
        preferredLang: input.preferredLang,
        userCategory: input.userCategory as BorrowerCategory,
        personaRef: input.personaRef ?? undefined,
      });

      return cred.user;
    } catch (err) {
      const message = client.formatFirebaseAuthError(
        err,
        "Registration failed."
      );
      setError(message);
      throw new Error(message);
    } finally {
      signingUpRef.current = false;
    }
  }, [ensureAuthSubscription]);

  const signOut = useCallback(async (): Promise<void> => {
    setError(null);
    const { firebaseAuth, client } = await loadFirebaseModules();
    if (client.isFirebaseClientConfigured()) {
      await firebaseAuth.signOut(client.getFirebaseAuth());
    }
    hydratedUidRef.current = null;
    inFlightTokenHydrateRef.current = null;
    inFlightProfileFetchUidRef.current = null;
    profileCache.clear();
    setAuthSessionHint(false);
    setUser(null);
    setRole(null);
    setProfile(null);
    clearBorrowerUiSession();
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    setError(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      const msg = "Please enter a valid email address.";
      setError(msg);
      throw new Error(msg);
    }
    const { firebaseAuth, client } = await loadFirebaseModules();
    try {
      const auth = client.getFirebaseAuth();
      await firebaseAuth.sendPasswordResetEmail(auth, trimmed);
    } catch (err) {
      const message = client.formatFirebaseAuthError(
        err,
        "Unable to send password reset email."
      );
      setError(message);
      throw new Error(message);
    }
  }, []);

  const getIdToken = useCallback(
    async (forceRefresh: boolean = false): Promise<string | null> => {
      const currentUser = userRef.current;
      if (currentUser) {
        return currentUser.getIdToken(forceRefresh);
      }
      const { client } = await loadFirebaseModules();
      return client.getCurrentIdToken(forceRefresh);
    },
    []
  );

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const idToken = await getIdToken(false);
    if (!idToken) return null;
    const fetched = await fetchProfileWithToken(idToken);
    if (fetched) {
      const cacheKey = userRef.current?.uid ?? fetched.id;
      if (cacheKey) {
        profileCache.set(cacheKey, fetched);
      }
      setProfile(fetched);
      setRole(fetched.role);
    }
    return fetched;
  }, [getIdToken]);

  const needsProfileCompletion = useMemo(() => {
    if (!user || !profile) return false;
    const effectiveRole = role ?? profile.role ?? "user";
    if (effectiveRole !== "user") return false;
    const isGoogle =
      profile.authProvider === "google" ||
      (Array.isArray(profile.providers) &&
        profile.providers.some((providerId) => providerId === "google.com"));
    if (!isGoogle) return false;
    return !profile.mobile || !profile.userCategory;
  }, [user, role, profile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role,
      profile,
      loading,
      error,
      needsProfileCompletion,
      pendingGoogleLink,
      clearPendingGoogleLink,
      googleRedirectResult,
      consumeGoogleRedirectResult,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      sendPasswordReset,
      getIdToken,
      refreshProfile,
    }),
    [
      user,
      role,
      profile,
      loading,
      error,
      needsProfileCompletion,
      pendingGoogleLink,
      clearPendingGoogleLink,
      googleRedirectResult,
      consumeGoogleRedirectResult,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      sendPasswordReset,
      getIdToken,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Returns the AuthContext value; throws if called outside <AuthProvider>.
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}

/**
 * Returns the AuthContext value or null when rendered outside <AuthProvider> (e.g. isolated unit tests).
 */
export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
