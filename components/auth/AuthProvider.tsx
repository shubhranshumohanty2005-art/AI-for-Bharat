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
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import type { Lang, Role } from "@/lib/contracts";
import {
  clearBorrowerUiSession,
  saveUiPreferences,
  type BorrowerCategory,
} from "@/lib/api/borrowerSession";
import {
  formatFirebaseAuthError,
  getCurrentIdToken,
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";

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

export interface AuthContextValue {
  user: User | null;
  role: Role | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<User>;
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const signingUpRef = useRef<boolean>(false);
  const hydratedUidRef = useRef<string | null>(null);
  const inFlightHydrateRef = useRef<Promise<void> | null>(null);

  const hydrateFromUser = useCallback(
    async (nextUser: User, fetchProfile: boolean): Promise<void> => {
      const tokenResult = await nextUser.getIdTokenResult();
      const resolvedRole = normalizeRole(tokenResult.claims?.role);
      setUser(nextUser);
      setRole(resolvedRole);

      if (!fetchProfile || signingUpRef.current) {
        return;
      }

      if (inFlightHydrateRef.current && hydratedUidRef.current === nextUser.uid) {
        await inFlightHydrateRef.current;
        return;
      }

      hydratedUidRef.current = nextUser.uid;
      const promise = (async () => {
        try {
          const fetched = await fetchProfileWithToken(tokenResult.token);
          if (fetched) {
            setProfile(fetched);
          }
        } catch {
          // Non-fatal if offline or profile endpoint unreachable transiently
        } finally {
          inFlightHydrateRef.current = null;
        }
      })();
      inFlightHydrateRef.current = promise;
      await promise;
    },
    []
  );

  useEffect(() => {
    if (!isFirebaseClientConfigured()) {
      setLoading(false);
      return;
    }

    let active = true;
    const auth = getFirebaseAuth();

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      if (!nextUser) {
        hydratedUidRef.current = null;
        inFlightHydrateRef.current = null;
        setUser(null);
        setRole(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      void hydrateFromUser(nextUser, true).finally(() => {
        if (active) setLoading(false);
      });
    });

    const unsubToken = onIdTokenChanged(auth, (nextUser) => {
      if (!active || !nextUser) return;
      const needsProfileFetch = hydratedUidRef.current !== nextUser.uid;
      void hydrateFromUser(nextUser, needsProfileFetch);
    });

    return () => {
      active = false;
      unsubAuth();
      unsubToken();
    };
  }, [hydrateFromUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<User> => {
      setError(null);
      try {
        const auth = getFirebaseAuth();
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await hydrateFromUser(cred.user, true);
        return cred.user;
      } catch (err) {
        const message = formatFirebaseAuthError(err, "Sign-in failed.");
        setError(message);
        throw new Error(message);
      }
    },
    [hydrateFromUser]
  );

  const signUp = useCallback(async (input: SignUpInput): Promise<User> => {
    setError(null);
    signingUpRef.current = true;
    try {
      const auth = getFirebaseAuth();
      const cred = await createUserWithEmailAndPassword(
        auth,
        input.email.trim(),
        input.password
      );
      const trimmedName = input.fullName.trim();
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName });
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
      setUser(cred.user);
      setRole(createdProfile?.role ?? "user");
      setProfile(createdProfile);

      saveUiPreferences({
        preferredLang: input.preferredLang,
        userCategory: input.userCategory as BorrowerCategory,
        personaRef: input.personaRef ?? undefined,
      });

      return cred.user;
    } catch (err) {
      const message = formatFirebaseAuthError(err, "Registration failed.");
      setError(message);
      throw new Error(message);
    } finally {
      signingUpRef.current = false;
    }
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    setError(null);
    if (isFirebaseClientConfigured()) {
      await firebaseSignOut(getFirebaseAuth());
    }
    hydratedUidRef.current = null;
    inFlightHydrateRef.current = null;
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
    try {
      const auth = getFirebaseAuth();
      await sendPasswordResetEmail(auth, trimmed);
    } catch (err) {
      const message = formatFirebaseAuthError(
        err,
        "Unable to send password reset email."
      );
      setError(message);
      throw new Error(message);
    }
  }, []);

  const getIdToken = useCallback(
    async (forceRefresh: boolean = false): Promise<string | null> => {
      if (user) {
        return user.getIdToken(forceRefresh);
      }
      return getCurrentIdToken(forceRefresh);
    },
    [user]
  );

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const idToken = await getIdToken(false);
    if (!idToken) return null;
    const fetched = await fetchProfileWithToken(idToken);
    if (fetched) {
      setProfile(fetched);
      setRole(fetched.role);
    }
    return fetched;
  }, [getIdToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role,
      profile,
      loading,
      error,
      signIn,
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
      signIn,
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
