import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  type Auth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;

/**
 * Returns true when Firebase Web config env vars are present or emulator mode is active.
 */
export function isFirebaseClientConfigured(): boolean {
  if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true") {
    return true;
  }
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId
  );
}

/**
 * Returns the singleton Firebase App instance using modular v9+ SDK.
 */
export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }

  const useEmulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true";
  if (useEmulator) {
    return initializeApp({
      apiKey: firebaseConfig.apiKey || "demo-emulator-api-key",
      authDomain:
        firebaseConfig.authDomain || "ai-for-bharat-8dee3.firebaseapp.com",
      projectId: firebaseConfig.projectId || "ai-for-bharat-8dee3",
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
      appId: firebaseConfig.appId || "1:000000000000:web:emulator",
      measurementId: firebaseConfig.measurementId,
    });
  }

  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error(
      "Firebase client is not configured. Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, and NEXT_PUBLIC_FIREBASE_PROJECT_ID."
    );
  }

  return initializeApp(firebaseConfig);
}

/**
 * Returns the singleton Firebase Auth instance, connecting to the local Auth Emulator once if enabled.
 */
export function getFirebaseAuth(): Auth {
  const auth = getAuth(getFirebaseApp());
  if (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true" &&
    !authEmulatorConnected
  ) {
    authEmulatorConnected = true;
    const rawHost =
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
    const emulatorUrl = rawHost.startsWith("http")
      ? rawHost
      : `http://${rawHost}`;
    try {
      connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
    } catch {
      // Ignore if already connected across Next.js HMR re-evaluation
    }
  }
  return auth;
}

/**
 * Returns the singleton Firestore instance, connecting to the local Firestore Emulator once if enabled.
 */
export function getFirebaseDb(): Firestore {
  const db = getFirestore(getFirebaseApp());
  if (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true" &&
    !firestoreEmulatorConnected
  ) {
    firestoreEmulatorConnected = true;
    const rawHost =
      process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
    const [hostPart, portPart] = rawHost.split(":");
    const host = hostPart || "127.0.0.1";
    const port = Number(portPart) || 8080;
    try {
      connectFirestoreEmulator(db, host, port);
    } catch {
      // Ignore if already connected across Next.js HMR re-evaluation
    }
  }
  return db;
}

/**
 * Dynamically retrieves the current signed-in user's Firebase ID token.
 */
export async function getCurrentIdToken(
  forceRefresh: boolean = false
): Promise<string | null> {
  if (typeof window === "undefined") return null;
  if (!isFirebaseClientConfigured()) return null;
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  return currentUser.getIdToken(forceRefresh);
}

/**
 * Maps common Firebase Auth error codes to user-friendly messages.
 */
export function formatFirebaseAuthError(
  err: unknown,
  fallbackMessage: string
): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password. Please check your credentials and try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Please sign in instead.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password must be at least 6 characters long.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error reaching authentication service. Check your connection or Firebase Emulator.";
    default:
      return err instanceof Error ? err.message : fallbackMessage;
  }
}
