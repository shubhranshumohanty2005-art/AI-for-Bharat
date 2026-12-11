import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  type Auth,
} from "firebase/auth";
import type { Lang } from "@/lib/contracts";
import type { Firestore } from "firebase/firestore";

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
let ignoredEmulatorWarned = false;

export interface ClientEmulatorCheckInput {
  flag?: string;
  nodeEnv?: string;
  hostname?: string;
}

/**
 * Returns true ONLY when NEXT_PUBLIC_USE_FIREBASE_EMULATOR==="true",
 * NODE_ENV!=="production", and browser hostname is localhost or 127.0.0.1.
 */
export function shouldUseClientEmulators(
  override?: ClientEmulatorCheckInput
): boolean {
  const flag =
    override?.flag !== undefined
      ? override.flag
      : process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR;
  const nodeEnv =
    override?.nodeEnv !== undefined ? override.nodeEnv : process.env.NODE_ENV;
  const hostname =
    override?.hostname !== undefined
      ? override.hostname
      : typeof window !== "undefined"
        ? window.location.hostname
        : "";

  const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
  const allowed = flag === "true" && nodeEnv !== "production" && isLocalhost;

  if (
    !allowed &&
    flag === "true" &&
    !override &&
    typeof window !== "undefined" &&
    !ignoredEmulatorWarned
  ) {
    ignoredEmulatorWarned = true;
    console.warn(
      `[Firebase Client] NEXT_PUBLIC_USE_FIREBASE_EMULATOR="true" ignored on non-dev or non-localhost origin (NODE_ENV="${nodeEnv}", host="${hostname}").`
    );
  }

  return allowed;
}

/**
 * Returns true when Firebase Web config env vars are present or local dev emulator mode is active.
 */
export function isFirebaseClientConfigured(): boolean {
  if (shouldUseClientEmulators()) {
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

/**
 * Extracts the normalized Firebase Auth error code (`auth/...`) if present.
 */
export function extractFirebaseErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    return String((err as { code?: unknown }).code ?? "");
  }
  return "";
}

const AUTH_ERROR_MESSAGES: Record<string, Record<Lang, string>> = {
  "auth/invalid-credential": {
    en: "Invalid email or password. Please check your credentials and try again.",
    hi: "अमान्य ईमेल या पासवर्ड। कृपया अपना विवरण जांचें और पुनः प्रयास करें।",
    or: "ଭୁଲ୍ ଇମେଲ୍ କିମ୍ବା ପାସୱାର୍ଡ। ଦୟାକରି ଆପଣଙ୍କ ତଥ୍ୟ ଯାଞ୍ଚ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
  },
  "auth/email-already-in-use": {
    en: "An account with this email already exists. Please sign in instead.",
    hi: "इस ईमेल के साथ पहले से ही एक खाता मौजूद है। कृपया साइन इन करें।",
    or: "ଏହି ଇମେଲ୍ ସହିତ ପୂର୍ବରୁ ଏକ ଖାତା ଅଛି। ଦୟାକରି ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।",
  },
  "auth/invalid-email": {
    en: "Please enter a valid email address.",
    hi: "कृपया एक मान्य ईमेल पता दर्ज करें।",
    or: "ଦୟାକରି ଏକ ସଠିକ୍ ଇମେଲ୍ ଠିକଣା ଦିଅନ୍ତୁ।",
  },
  "auth/weak-password": {
    en: "Password must be at least 6 characters long.",
    hi: "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।",
    or: "ପାସୱାର୍ଡ ସର୍ବନିମ୍ନ ୬ ଅକ୍ଷରର ହେବା ଆବଶ୍ୟକ।",
  },
  "auth/too-many-requests": {
    en: "Too many attempts. Please wait a moment and try again.",
    hi: "बहुत अधिक प्रयास हुए हैं। कृपया कुछ देर प्रतीक्षा करें और पुनः प्रयास करें।",
    or: "ଅଧିକ ଥର ଚେଷ୍ଟା କରାଯାଇଛି। ଦୟାକରି କିଛି ସମୟ ଅପେକ୍ଷା କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
  },
  "auth/network-request-failed": {
    en: "Network error reaching authentication service. Check your connection or Firebase Emulator.",
    hi: "प्रमाणीकरण सेवा से जुड़ने में नेटवर्क त्रुटि हुई। अपना इंटरनेट कनेक्शन जांचें।",
    or: "ପ୍ରମାଣୀକରଣ ସେବା ସହିତ ଯୋଗାଯୋଗ କରିବାରେ ନେଟୱାର୍କ ତ୍ରୁଟି। ଆପଣଙ୍କ ଇଣ୍ଟରନେଟ୍ ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
  "auth/unauthorized-domain": {
    en: "This domain is not authorized for Google Sign-In. Please contact support or add this domain in Firebase Authentication settings.",
    hi: "यह डोमेन Google साइन-इन के लिए अधिकृत नहीं है। कृपया Firebase Authentication सेटिंग्स जांचें।",
    or: "ଏହି ଡୋମେନ୍ Google ସାଇନ୍-ଇନ୍ ପାଇଁ ଅନୁମୋଦିତ ନୁହେଁ। ଦୟାକରି Firebase Authentication ସେଟିଂସ୍ ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
  "auth/account-exists-with-different-credential": {
    en: "An account already exists with this email using email and password. Sign in with your email and password first to link your Google account.",
    hi: "इस ईमेल से पहले से ईमेल/पासवर्ड खाता मौजूद है। अपने Google खाते को लिंक करने के लिए पहले ईमेल और पासवर्ड से साइन इन करें।",
    or: "ଏହି ଇମେଲ୍‌ରେ ପୂର୍ବରୁ ଇମେଲ୍/ପାସୱାର୍ଡ ଖାତା ଅଛି। ଆପଣଙ୍କ Google ଖାତା ଲିଙ୍କ୍ କରିବାକୁ ପ୍ରଥମେ ଇମେଲ୍ ଓ ପାସୱାର୍ଡ ସହିତ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।",
  },
  "auth/operation-not-allowed": {
    en: "Google Sign-In is currently not enabled for this project. Enable Google in Firebase Authentication Sign-in methods.",
    hi: "इस प्रोजेक्ट में अभी Google साइन-इन सक्षम नहीं है। कृपया Firebase Authentication में Google प्रदाता चालू करें।",
    or: "ଏହି ପ୍ରୋଜେକ୍ଟରେ ବର୍ତ୍ତମାନ Google ସାଇନ୍-ଇନ୍ ସକ୍ରିୟ ନାହିଁ। ଦୟାକରି Firebase Authentication ରେ Google ଚାଲୁ କରନ୍ତୁ।",
  },
  "auth/user-disabled": {
    en: "This account has been disabled. Please contact your support or compliance team.",
    hi: "यह खाता अक्षम कर दिया गया है। कृपया सहायता या अनुपालन टीम से संपर्क करें।",
    or: "ଏହି ଖାତାଟି ନିଷ୍କ୍ରିୟ କରାଯାଇଛି। ଦୟାକରି ସହାୟତା କିମ୍ବା ଅନୁପାଳନ ଦଳ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ।",
  },
  "auth/popup-blocked": {
    en: "Your browser blocked the Google sign-in popup. Allow popups or wait for redirect.",
    hi: "आपके ब्राउज़र ने Google साइन-इन पॉपअप को ब्लॉक कर दिया है। पॉपअप की अनुमति दें या रीडायरेक्ट की प्रतीक्षा करें।",
    or: "ଆପଣଙ୍କ ବ୍ରାଉଜର୍ Google ସାଇନ୍-ଇନ୍ ପପ୍ଅପ୍ ବନ୍ଦ କରିଛି। ପପ୍ଅପ୍ ଅନୁମତି ଦିଅନ୍ତୁ କିମ୍ବା ରିଡାଇରେକ୍ଟ ଅପେକ୍ଷା କରନ୍ତୁ।",
  },
  "auth/cancelled-popup-request": {
    en: "Previous Google sign-in window was cancelled. Please try again.",
    hi: "पिछला Google साइन-इन अनुरोध रद्द हो गया था। कृपया पुनः प्रयास करें।",
    or: "ପୂର୍ବ Google ସାଇନ୍-ଇନ୍ ଅନୁରୋଧ ବାତିଲ୍ ହୋଇଥିଲା। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
  },
  "auth/popup-closed-by-user": {
    en: "Google sign-in popup was closed before completion.",
    hi: "पूरा होने से पहले Google साइन-इन विंडो बंद कर दी गई।",
    or: "ସମ୍ପୂର୍ଣ୍ଣ ହେବା ପୂର୍ବରୁ Google ସାଇନ୍-ଇନ୍ ୱିଣ୍ଡୋ ବନ୍ଦ ହୋଇଗଲା।",
  },
};

/**
 * Maps common Firebase Auth error codes to user-friendly translated messages.
 */
export function formatFirebaseAuthError(
  err: unknown,
  fallbackMessage: string,
  lang: Lang = "en"
): string {
  const code = extractFirebaseErrorCode(err);
  const safeLang: Lang = lang === "hi" || lang === "or" ? lang : "en";
  const normalizedCode =
    code === "auth/wrong-password" || code === "auth/user-not-found"
      ? "auth/invalid-credential"
      : code;

  const translated = AUTH_ERROR_MESSAGES[normalizedCode];
  if (translated) {
    return translated[safeLang] ?? translated.en;
  }

  return err instanceof Error ? err.message : fallbackMessage;
}
