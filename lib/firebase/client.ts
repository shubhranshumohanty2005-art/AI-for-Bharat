import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  type Auth,
} from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import {
  extractFirebaseErrorCode,
  formatFirebaseAuthError,
  getClientLanguageCookie,
  isFirebaseClientConfigured,
  shouldUseClientEmulators,
  type ClientEmulatorCheckInput,
} from "./errors";

export {
  extractFirebaseErrorCode,
  formatFirebaseAuthError,
  getClientLanguageCookie,
  isFirebaseClientConfigured,
  shouldUseClientEmulators,
  type ClientEmulatorCheckInput,
};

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
 * Returns the singleton Firebase App instance using modular v9+ SDK.
 */
export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }

  if (shouldUseClientEmulators()) {
    return initializeApp({
      apiKey: firebaseConfig.apiKey || "emulator-local-api-key",
      authDomain:
        firebaseConfig.authDomain || "ai-for-bharat-8dee3.firebaseapp.com",
      projectId: firebaseConfig.projectId || "ai-for-bharat-8dee3",
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
      appId: firebaseConfig.appId || "1:000000000000:web:emulator",
      measurementId: firebaseConfig.measurementId,
    });
  }

  if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId) {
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
  if (shouldUseClientEmulators() && !authEmulatorConnected) {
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
 * Async helper returning the initialized Firebase App, Auth, and GoogleAuthProvider.
 */
export async function getFirebaseClientAsync(): Promise<{
  app: FirebaseApp;
  auth: Auth;
  createGoogleAuthProvider: () => GoogleAuthProvider;
}> {
  const app = getFirebaseApp();
  const auth = getFirebaseAuth();
  return {
    app,
    auth,
    createGoogleAuthProvider: getGoogleAuthProvider,
  };
}

/**
 * Lazily returns the singleton Firestore instance, connecting to the local Firestore Emulator once if enabled.
 */
export async function getFirebaseDb(): Promise<Firestore> {
  const { connectFirestoreEmulator, getFirestore } = await import(
    "firebase/firestore"
  );
  const db = getFirestore(getFirebaseApp());
  if (shouldUseClientEmulators() && !firestoreEmulatorConnected) {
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
 * Creates a fresh configured GoogleAuthProvider instance (email + profile scopes, account selector prompt).
 */
export function getGoogleAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope("email");
  provider.addScope("profile");
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}
