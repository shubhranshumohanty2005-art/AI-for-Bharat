import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import type { Role } from "@/lib/contracts";
import {
  extractFirebaseErrorCode,
  formatFirebaseAuthError,
  getCurrentIdToken,
  getFirebaseAuth,
  getGoogleAuthProvider,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import { ensureMaskedRef } from "./utils";

export type OfficerPortalRole = Extract<Role, "officer" | "admin">;

export interface OfficerSession {
  userId: string;
  maskedRef: string;
  email: string;
  role: OfficerPortalRole;
  authMode: "firebase";
}

export const OFFICER_ROLE_REJECTED_MESSAGE =
  "Access denied: this account does not have an officer or admin role claim.";
export const OFFICER_EMAIL_UNVERIFIED_MESSAGE =
  "Access denied: your work email address must be verified before signing in.";

let pendingOfficerAuthError: string | null = null;

export function consumePendingOfficerAuthError(): string | null {
  const msg = pendingOfficerAuthError;
  pendingOfficerAuthError = null;
  return msg;
}

/**
 * Resolves an OfficerSession from a Firebase User's ID token custom claims.
 * Returns null when no user is signed in or when the account lacks officer/admin role claims.
 */
export async function resolveOfficerSession(
  user: User | null,
  forceRefresh: boolean = false
): Promise<OfficerSession | null> {
  if (!user) return null;
  const tokenResult = await user.getIdTokenResult(forceRefresh);
  const claimRole = tokenResult.claims?.role;
  if (claimRole !== "officer" && claimRole !== "admin") {
    return null;
  }

  if (!user.emailVerified) {
    return null;
  }

  return {
    userId: user.uid,
    maskedRef: ensureMaskedRef(
      user.uid,
      claimRole === "admin" ? "ADM" : "OFF"
    ),
    email: user.email ?? "",
    role: claimRole,
    authMode: "firebase",
  };
}

async function recordStaffLoginEvent(user: User): Promise<void> {
  try {
    const token = await user.getIdToken();
    if (!token || typeof fetch !== "function") return;
    await fetch("/api/auth/staff-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ event: "login" }),
    });
  } catch {
    // Non-blocking audit log notification
  }
}

/**
 * Reads the active Firebase Auth user and derives an OfficerSession if authorized.
 */
export async function getCurrentOfficerSession(
  forceRefresh: boolean = false
): Promise<OfficerSession | null> {
  if (typeof window === "undefined") return null;
  if (!isFirebaseClientConfigured()) return null;
  const auth = getFirebaseAuth();
  return resolveOfficerSession(auth.currentUser, forceRefresh);
}

/**
 * Subscribes to Firebase Auth state changes and resolves OfficerSession updates.
 */
export function onOfficerAuthStateChanged(
  callback: (session: OfficerSession | null) => void
): () => void {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) {
    callback(null);
    return () => {};
  }
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, (user) => {
    void resolveOfficerSession(user)
      .then((session) => callback(session))
      .catch(() => callback(null));
  });
}

/**
 * Dynamically retrieves a fresh Firebase ID token Authorization header for officer/admin API requests.
 */
export async function getOfficerAuthHeaders(
  forceRefresh: boolean = false
): Promise<Record<string, string>> {
  const token = await getCurrentIdToken(forceRefresh);
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Async alias for getOfficerAuthHeaders() so API callers always attach a fresh Bearer token.
 */
export async function buildAuthHeaders(
  _session?: OfficerSession | null
): Promise<Record<string, string>> {
  return getOfficerAuthHeaders();
}

/**
 * Verifies role claim first, then email verification for staff accounts.
 */
async function validateStaffUser(
  user: User
): Promise<{ session: OfficerSession | null; rejectionMessage: string | null }> {
  const tokenResult = await user.getIdTokenResult(true);
  const claimRole = tokenResult.claims?.role;
  if (claimRole !== "officer" && claimRole !== "admin") {
    return { session: null, rejectionMessage: OFFICER_ROLE_REJECTED_MESSAGE };
  }
  if (!user.emailVerified) {
    return { session: null, rejectionMessage: OFFICER_EMAIL_UNVERIFIED_MESSAGE };
  }
  return {
    session: {
      userId: user.uid,
      maskedRef: ensureMaskedRef(
        user.uid,
        claimRole === "admin" ? "ADM" : "OFF"
      ),
      email: user.email ?? "",
      role: claimRole,
      authMode: "firebase",
    },
    rejectionMessage: null,
  };
}

/**
 * Signs into Firebase Auth with email/password and verifies officer or admin custom role claims.
 */
export async function loginOfficerWithCredentials(params: {
  email: string;
  password: string;
}): Promise<OfficerSession> {
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!email || !email.includes("@")) {
    throw new Error("Please enter a valid work email address.");
  }
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  try {
    const auth = getFirebaseAuth();
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const { session, rejectionMessage } = await validateStaffUser(cred.user);
    if (!session) {
      const msg = rejectionMessage ?? OFFICER_ROLE_REJECTED_MESSAGE;
      pendingOfficerAuthError = msg;
      await signOut(auth);
      throw new Error(msg);
    }
    pendingOfficerAuthError = null;
    void recordStaffLoginEvent(cred.user);
    return session;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err, "Firebase sign-in failed."));
  }
}

/**
 * Signs into Firebase Auth via Google and strictly enforces officer or admin custom role claims.
 */
export async function loginOfficerWithGoogle(): Promise<OfficerSession | null> {
  const auth = getFirebaseAuth();
  const provider = getGoogleAuthProvider();

  try {
    const cred = await signInWithPopup(auth, provider);
    const { session, rejectionMessage } = await validateStaffUser(cred.user);
    if (!session) {
      const msg = rejectionMessage ?? OFFICER_ROLE_REJECTED_MESSAGE;
      pendingOfficerAuthError = msg;
      await signOut(auth);
      throw new Error(msg);
    }
    pendingOfficerAuthError = null;
    void recordStaffLoginEvent(cred.user);
    return session;
  } catch (err) {
    const code = extractFirebaseErrorCode(err);
    if (code === "auth/popup-closed-by-user") {
      return null;
    }
    if (
      code === "auth/popup-blocked" ||
      code === "auth/cancelled-popup-request"
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw new Error(formatFirebaseAuthError(err, "Google sign-in failed."));
  }
}

/**
 * Sends a Firebase password reset email for an officer or admin account.
 */
export async function sendOfficerPasswordReset(email: string): Promise<void> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes("@")) {
    throw new Error("Please enter a valid work email address first.");
  }
  try {
    const auth = getFirebaseAuth();
    await sendPasswordResetEmail(auth, trimmed);
  } catch (err) {
    throw new Error(
      formatFirebaseAuthError(err, "Unable to send password reset email.")
    );
  }
}

/**
 * Signs out of Firebase Auth for the Officer / Admin portal.
 */
export async function signOutOfficer(): Promise<void> {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) return;
  await signOut(getFirebaseAuth());
}

export const clearOfficerSession = signOutOfficer;
