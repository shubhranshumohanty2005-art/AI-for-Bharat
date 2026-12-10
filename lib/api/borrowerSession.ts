import type { Lang, SimulateFailureMode } from "@/lib/contracts";
import {
  mapPersonaToDemoUserId,
  setActiveDemoUserId,
  type AssistedSessionState,
} from "@/lib/api/userClient";

export type BorrowerCategory =
  | "farmer"
  | "student"
  | "vendor"
  | "gig_worker"
  | "shg_member"
  | "other";

export interface BorrowerProfileSession {
  userId: string;
  fullName: string;
  mobile: string;
  preferredLang: Lang;
  userCategory: BorrowerCategory;
  personaRef: string;
  authMode: "otp" | "demo" | "registered";
  simulateMode: SimulateFailureMode;
  speechRate: 0.8 | 1.0 | 1.2;
  notificationsEnabled: boolean;
  highContrastText: boolean;
  loggedInAt: string;
}

const BORROWER_SESSION_KEY = "creditsetu_borrower_session_v2";
const LANG_PREF_KEY = "creditsetu_lang_pref_v2";

export function categoryToPersonaRef(category: BorrowerCategory): string {
  switch (category) {
    case "farmer":
      return "small-farmer";
    case "student":
      return "college-student";
    case "vendor":
      return "veg-vendor";
    case "gig_worker":
      return "gig-rider";
    case "shg_member":
      return "shg-member";
    case "other":
    default:
      return "tailor-shopkeeper";
  }
}

export function loadSavedLang(): Lang {
  if (typeof window === "undefined") return "en";
  const raw = window.localStorage.getItem(LANG_PREF_KEY);
  if (raw === "hi" || raw === "or" || raw === "en") return raw;
  return "en";
}

export function savePreferredLang(lang: Lang): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LANG_PREF_KEY, lang);
}

export function loadBorrowerSession(): BorrowerProfileSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BORROWER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BorrowerProfileSession;
    if (!parsed || typeof parsed.userId !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveBorrowerSession(
  input: Partial<BorrowerProfileSession> & {
    fullName?: string;
    personaRef?: string;
    userCategory?: BorrowerCategory;
    preferredLang?: Lang;
  }
): BorrowerProfileSession {
  const existing = loadBorrowerSession();
  const category = input.userCategory ?? existing?.userCategory ?? "gig_worker";
  const personaRef =
    input.personaRef ?? existing?.personaRef ?? categoryToPersonaRef(category);
  const userId = input.userId ?? existing?.userId ?? mapPersonaToDemoUserId(personaRef);
  const preferredLang = input.preferredLang ?? existing?.preferredLang ?? loadSavedLang();

  const next: BorrowerProfileSession = {
    userId,
    fullName: input.fullName?.trim() || existing?.fullName || "Abhishek",
    mobile: input.mobile?.trim() || existing?.mobile || "9876543210",
    preferredLang,
    userCategory: category,
    personaRef,
    authMode: input.authMode ?? existing?.authMode ?? "demo",
    simulateMode: input.simulateMode ?? existing?.simulateMode ?? "none",
    speechRate: input.speechRate ?? existing?.speechRate ?? 1.0,
    notificationsEnabled:
      input.notificationsEnabled ?? existing?.notificationsEnabled ?? true,
    highContrastText: input.highContrastText ?? existing?.highContrastText ?? false,
    loggedInAt: existing?.loggedInAt ?? new Date().toISOString(),
  };

  setActiveDemoUserId(next.userId);
  savePreferredLang(next.preferredLang);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(BORROWER_SESSION_KEY, JSON.stringify(next));
  }
  return next;
}

export function clearBorrowerSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(BORROWER_SESSION_KEY);
  window.localStorage.removeItem("creditsetu_demo_user_id_v1");
}

export function createDemoSessionForPersona(
  personaRef: string,
  lang: Lang,
  fullName?: string
): BorrowerProfileSession {
  const userId = mapPersonaToDemoUserId(personaRef);
  const nameMap: Record<string, string> = {
    "gig-rider": "Ramesh Nayak",
    "veg-vendor": "Lakshmi Devi",
    "shg-member": "Sunita Swain",
    "college-student": "Arjun Verma",
    "small-farmer": "Harish Patel",
    "tailor-shopkeeper": "Imran Ansari",
    "domestic-worker": "Kavita Behera",
    "inconsistent-data": "Abhishek (Drill F5)",
  };
  const catMap: Record<string, BorrowerCategory> = {
    "gig-rider": "gig_worker",
    "veg-vendor": "vendor",
    "shg-member": "shg_member",
    "college-student": "student",
    "small-farmer": "farmer",
    "tailor-shopkeeper": "other",
    "domestic-worker": "other",
    "inconsistent-data": "other",
  };
  return saveBorrowerSession({
    userId,
    fullName: fullName || nameMap[personaRef] || "Abhishek",
    mobile: "9876543210",
    preferredLang: lang,
    userCategory: catMap[personaRef] ?? "other",
    personaRef,
    authMode: "demo",
  });
}

export type { AssistedSessionState };
