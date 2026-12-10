import type { Lang, SimulateFailureMode } from "@/lib/contracts";

export type BorrowerCategory =
  | "farmer"
  | "student"
  | "vendor"
  | "gig_worker"
  | "shg_member"
  | "other";

export interface BorrowerUiPreferences {
  preferredLang: Lang;
  userCategory: BorrowerCategory;
  personaRef: string;
  simulateMode: SimulateFailureMode;
  speechRate: 0.8 | 1.0 | 1.2;
  notificationsEnabled: boolean;
  highContrastText: boolean;
}

const UI_PREFS_KEY = "creditsetu_ui_prefs_v1";
const LANG_PREF_KEY = "creditsetu_lang_pref_v2";

export const DEMO_BORROWER_PASSWORD = "CreditSetu@2026";

const PERSONA_DEMO_EMAIL_MAP: Record<string, string> = {
  "gig-rider": "arjun@creditsetu.demo",
  "college-student": "arjun@creditsetu.demo",
  "small-farmer": "arjun@creditsetu.demo",
  "veg-vendor": "lakshmi@creditsetu.demo",
  "shg-member": "lakshmi@creditsetu.demo",
  "domestic-worker": "meera@creditsetu.demo",
  "tailor-shopkeeper": "meera@creditsetu.demo",
  "inconsistent-data": "meera@creditsetu.demo",
};

/**
 * Resolves a synthetic demo persona ref to its seeded Firebase Auth demo account email.
 */
export function getDemoEmailForPersona(personaRef: string): string {
  return PERSONA_DEMO_EMAIL_MAP[personaRef] ?? "arjun@creditsetu.demo";
}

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

const DEFAULT_UI_PREFS: BorrowerUiPreferences = {
  preferredLang: "en",
  userCategory: "gig_worker",
  personaRef: "gig-rider",
  simulateMode: "none",
  speechRate: 1.0,
  notificationsEnabled: true,
  highContrastText: false,
};

/**
 * Loads non-PII UI preferences (language, speech rate, contrast, persona selection) from localStorage.
 */
export function loadUiPreferences(): BorrowerUiPreferences {
  const savedLang = loadSavedLang();
  if (typeof window === "undefined") {
    return { ...DEFAULT_UI_PREFS, preferredLang: savedLang };
  }
  try {
    const raw = window.localStorage.getItem(UI_PREFS_KEY);
    if (!raw) {
      return { ...DEFAULT_UI_PREFS, preferredLang: savedLang };
    }
    const parsed = JSON.parse(raw) as Partial<BorrowerUiPreferences>;
    return {
      preferredLang: parsed.preferredLang ?? savedLang,
      userCategory: parsed.userCategory ?? DEFAULT_UI_PREFS.userCategory,
      personaRef: parsed.personaRef ?? DEFAULT_UI_PREFS.personaRef,
      simulateMode: parsed.simulateMode ?? DEFAULT_UI_PREFS.simulateMode,
      speechRate: parsed.speechRate ?? DEFAULT_UI_PREFS.speechRate,
      notificationsEnabled:
        parsed.notificationsEnabled ?? DEFAULT_UI_PREFS.notificationsEnabled,
      highContrastText:
        parsed.highContrastText ?? DEFAULT_UI_PREFS.highContrastText,
    };
  } catch {
    return { ...DEFAULT_UI_PREFS, preferredLang: savedLang };
  }
}

/**
 * Persists non-PII UI preferences to localStorage without storing fake user IDs or auth cookies.
 */
export function saveUiPreferences(
  patch: Partial<BorrowerUiPreferences>
): BorrowerUiPreferences {
  const current = loadUiPreferences();
  const next: BorrowerUiPreferences = {
    preferredLang: patch.preferredLang ?? current.preferredLang,
    userCategory: patch.userCategory ?? current.userCategory,
    personaRef: patch.personaRef ?? current.personaRef,
    simulateMode: patch.simulateMode ?? current.simulateMode,
    speechRate: patch.speechRate ?? current.speechRate,
    notificationsEnabled:
      patch.notificationsEnabled ?? current.notificationsEnabled,
    highContrastText: patch.highContrastText ?? current.highContrastText,
  };
  savePreferredLang(next.preferredLang);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(UI_PREFS_KEY, JSON.stringify(next));
  }
  return next;
}

/**
 * Clears stored borrower UI session state on sign-out while preserving explicit language choice.
 */
export function clearBorrowerUiSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(UI_PREFS_KEY);
  window.localStorage.removeItem("creditsetu_borrower_session_v2");
  window.localStorage.removeItem("creditsetu_demo_user_id_v1");
}
