import type { Role } from "@/lib/contracts";
import { ensureMaskedRef } from "./utils";

export type OfficerPortalRole = Extract<Role, "officer" | "admin">;

export interface OfficerSession {
  userId: string;
  maskedRef: string;
  email: string;
  role: OfficerPortalRole;
  authMode: "demo" | "firebase";
  token?: string;
}

const SESSION_STORAGE_KEY = "creditsetu_officer_session_v1";

export const DEMO_OFFICER_SESSION: OfficerSession = {
  userId: "officer-demo-1",
  maskedRef: "off_***d1",
  email: "officer@creditsetu.demo",
  role: "officer",
  authMode: "demo",
};

export const DEMO_ADMIN_SESSION: OfficerSession = {
  userId: "admin-demo-1",
  maskedRef: "adm_***d1",
  email: "admin@creditsetu.demo",
  role: "admin",
  authMode: "demo",
};

function setDemoCookies(session: OfficerSession | null): void {
  if (typeof document === "undefined") return;
  if (!session) {
    document.cookie = "creditsetu_demo_session=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "x-demo-user=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "x-demo-role=; path=/; max-age=0; SameSite=Lax";
    return;
  }
  const cookiePayload = encodeURIComponent(
    JSON.stringify({ userId: session.userId, role: session.role })
  );
  document.cookie = `creditsetu_demo_session=${cookiePayload}; path=/; max-age=86400; SameSite=Lax`;
  document.cookie = `x-demo-user=${encodeURIComponent(session.userId)}; path=/; max-age=86400; SameSite=Lax`;
  document.cookie = `x-demo-role=${encodeURIComponent(session.role)}; path=/; max-age=86400; SameSite=Lax`;
}

export function loadOfficerSession(): OfficerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfficerSession;
    if (
      parsed &&
      typeof parsed.userId === "string" &&
      (parsed.role === "officer" || parsed.role === "admin")
    ) {
      setDemoCookies(parsed);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveOfficerSession(session: OfficerSession): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
  setDemoCookies(session);
}

export function clearOfficerSession(): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  }
  setDemoCookies(null);
}

export function buildAuthHeaders(
  session: OfficerSession | null
): Record<string, string> {
  if (!session) return {};
  if (session.authMode === "firebase" && session.token) {
    return {
      Authorization: `Bearer ${session.token}`,
    };
  }
  return {
    "x-demo-user": session.userId,
    "x-demo-role": session.role,
  };
}

/**
 * Sign in via Firebase Auth if configured, or via DEMO_MODE credential check.
 */
export async function loginOfficerWithCredentials(params: {
  email: string;
  password: string;
  roleHint: OfficerPortalRole;
}): Promise<OfficerSession> {
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!email || !email.includes("@")) {
    throw new Error("Please enter a valid work email address.");
  }
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const firebaseApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const firebaseAuthDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const firebaseProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (firebaseApiKey && firebaseAuthDomain && firebaseProjectId) {
    try {
      const { initializeApp, getApps } = await import("firebase/app");
      const { getAuth, signInWithEmailAndPassword } = await import(
        "firebase/auth"
      );
      const app =
        getApps().length > 0
          ? getApps()[0]!
          : initializeApp({
              apiKey: firebaseApiKey,
              authDomain: firebaseAuthDomain,
              projectId: firebaseProjectId,
              appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
            });
      const auth = getAuth(app);
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const tokenResult = await cred.user.getIdTokenResult();
      const claimRole = tokenResult.claims?.role;
      const resolvedRole: OfficerPortalRole =
        claimRole === "admin"
          ? "admin"
          : claimRole === "officer"
          ? "officer"
          : params.roleHint;

      const session: OfficerSession = {
        userId: cred.user.uid,
        maskedRef: ensureMaskedRef(
          cred.user.uid,
          resolvedRole === "admin" ? "ADM" : "OFF"
        ),
        email,
        role: resolvedRole,
        authMode: "firebase",
        token: tokenResult.token,
      };
      saveOfficerSession(session);
      return session;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Firebase sign-in failed.";
      throw new Error(msg);
    }
  }

  // DEMO_MODE credential login mapped to seeded demo principals
  const inferredRole: OfficerPortalRole = email.includes("admin")
    ? "admin"
    : params.roleHint;
  const userId =
    inferredRole === "admin"
      ? "admin-demo-1"
      : email.includes("2")
        ? "officer-demo-2"
        : "officer-demo-1";

  const session: OfficerSession = {
    userId,
    maskedRef: inferredRole === "admin" ? "adm_***d1" : userId === "officer-demo-2" ? "off_***d2" : "off_***d1",
    email,
    role: inferredRole,
    authMode: "demo",
  };
  saveOfficerSession(session);
  return session;
}
