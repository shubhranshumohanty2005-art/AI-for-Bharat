import type { Lang, SimulateFailureMode } from "@/lib/contracts";
import { notifyLocaleLoaded, subscribeLocaleLoaded } from "./events";
import {
  formatSmsSummary,
  getBandLabel,
  getReasonLabel,
  getStatusLabel,
  getSyncLabel,
  t,
} from "@/lib/i18n";

export interface UiLocaleExtras {
  syntheticBadge: string;
  syntheticDisclaimer: string;
  notCibilScore: string;
  scoreValuetext: string;
  navTimeline: string;
  navBackToJourney: string;
  navWithdrawConsent: string;
  languageButtons: Record<Lang, string>;
  stepLabel: string;
  syncRetry: string;
  syncSimulateOffline: string;
  syncGoOnline: string;
  assisted: {
    bannerPrefix: string;
    centrePrefix: string;
    entryTitle: string;
    entryDesc: string;
    openButton: string;
    helperIdPlaceholder: string;
    centreCodePlaceholder: string;
    startButton: string;
    cancelButton: string;
    validationError: string;
  };
  welcome: {
    choosePersona: string;
    f5DrillTag: string;
    simulateAiLabel: string;
    simulateOptions: Record<SimulateFailureMode, string>;
    phoneLoginTitle: string;
    phoneLabel: string;
    phonePlaceholder: string;
    sendOtp: string;
    otpLabel: string;
    otpHint: string;
    verifyAndContinue: string;
    loggedInAs: string;
    continueToConsent: string;
    invalidPhone: string;
    invalidOtp: string;
  };
  consent: {
    retentionAuditSuffix: string;
    validityTitle: string;
    validityRange: string;
    scopesTitle: string;
  };
  sayIt: {
    micIdleHint: string;
    simulateSpeechFail: string;
    examplesTitle: string;
    examples: string[];
    submitButton: string;
    emptyQueryError: string;
    loadingProfile: string;
    recording: string;
    stopAndTranscribe: string;
  };
  checkIt: {
    title: string;
    subtitle: string;
    humanReviewTitle: string;
    humanReviewBody: string;
    tierLabel: string;
    confidenceLabel: string;
    seeResultButton: string;
    backToSayIt: string;
  };
  result: {
    title: string;
    readinessTitle: string;
    scoreUnavailable: string;
    outOf100: string;
    partialConsentNotice: string;
    reasonsTitle: string;
    schemesTitle: string;
    mayBeEligible: string;
    notYetEligible: string;
    criteriaMet: string;
    criteriaMissing: string;
    checklistTitle: string;
    effortLabels: { low: string; medium: string; high: string };
    smsTitle: string;
    smsCharsLabel: string;
    copySms: string;
    copiedSms: string;
    sendToOfficerTitle: string;
    lenderLabel: string;
    sendItButton: string;
  };
  timeline: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    startJourney: string;
    officerReasonTitle: string;
    officerIdLabel: string;
    decidedAtLabel: string;
    stageLabels: {
      submitted: string;
      consentRecorded: string;
      profileBuilt: string;
      explained: string;
      sentToOfficer: string;
      decision: string;
    };
  };
  withdraw: {
    buttonLabel: string;
    startFreshButton: string;
  };
  errors: {
    genericTitle: string;
    retryButton: string;
  };
}

const UI_EN: UiLocaleExtras = {
  syntheticBadge: "SYNTHETIC DATA",
  syntheticDisclaimer: "Illustrative Cash-Flow Readiness — NOT a real CIBIL score",
  notCibilScore: "Not a real CIBIL score",
  scoreValuetext: "{score} out of 100",
  navTimeline: "Status Timeline",
  navBackToJourney: "Back to Guided Journey",
  navWithdrawConsent: "Withdraw Consent",
  languageButtons: { en: "English", hi: "हिन्दी", or: "ଓଡ଼ିଆ" },
  stepLabel: "Step",
  syncRetry: "Retry",
  syncSimulateOffline: "Test Offline",
  syncGoOnline: "Go Online",
  assisted: {
    bannerPrefix: "Assisted by",
    centrePrefix: "Centre",
    entryTitle: "CSC / Family Helper Mode",
    entryDesc:
      "Helping someone check their readiness? Enter your Helper ID and confirm their permission.",
    openButton: "CSC / Family Helper",
    helperIdPlaceholder: "e.g. CSC-OD-104",
    centreCodePlaceholder: "e.g. OD-CTC-104",
    startButton: "Start Assisted Session",
    cancelButton: "Cancel",
    validationError:
      "Please enter a Helper ID (min 3 characters), centre code, and tick the consent box.",
  },
  welcome: {
    choosePersona: "2. Choose a cash-flow reference profile (8 profiles)",
    f5DrillTag: "F5 Drill: Insufficient / contradictory data",
    simulateAiLabel: "Dev Failure Drill (AI Fallback Simulation)",
    simulateOptions: {
      none: "Normal (Groq -> NVIDIA -> Template)",
      groq_fail: "Simulate Groq Fail (groq_fail -> NVIDIA)",
      nvidia_fail: "Simulate NVIDIA Fail (nvidia_fail)",
      both_fail: "Simulate Both AI Fail (both_fail -> Template)",
    },
    phoneLoginTitle: "3. Email & Password Sign-In",
    phoneLabel: "10-digit Mobile Number",
    phonePlaceholder: "9876543210",
    sendOtp: "Send OTP",
    otpLabel: "Enter 6-digit OTP",
    otpHint: "Sign in with your Firebase Email & Password",
    verifyAndContinue: "Verify & Continue",
    loggedInAs: "Signed in",
    continueToConsent: "Continue to Data Consent",
    invalidPhone: "Please enter a valid 10-digit mobile number.",
    invalidOtp: "Please enter a valid email and password (min 6 characters).",
  },
  consent: {
    retentionAuditSuffix: "Masked safety audit record kept for 1 year.",
    validityTitle: "Consent Validity Window",
    validityRange: "Valid for 90 days",
    scopesTitle: "Choose what to share",
  },
  sayIt: {
    micIdleHint: "Tap mic to speak (English, Hindi, or Odia)",
    simulateSpeechFail: "Test voice fallback",
    examplesTitle: "Tap a sample question",
    examples: [
      "Why was my loan rejected?",
      "How can I improve my cash-flow readiness?",
      "Which government schemes may fit me?",
    ],
    submitButton: "Check my readiness",
    emptyQueryError: "Please speak, type, or tap a sample question first.",
    loadingProfile: "Reading approved sources and preparing simple explanation...",
    recording: "Recording audio...",
    stopAndTranscribe: "Stop & Transcribe",
  },
  checkIt: {
    title: "Check it — Simple Explanation",
    subtitle: "Written in everyday words. Tap Listen to hear it read aloud.",
    humanReviewTitle: "A human officer will review this",
    humanReviewBody:
      "Some information is missing or our confidence is low. We will not guess — a trained loan officer will check your case carefully.",
    tierLabel: "Explanation source",
    confidenceLabel: "Confidence",
    seeResultButton: "See Readiness & Next Steps",
    backToSayIt: "Ask another question",
  },
  result: {
    title: "Your Cash-Flow Readiness & Plan",
    readinessTitle: "Cash-Flow Readiness",
    scoreUnavailable: "Insufficient Data",
    outOf100: "out of 100",
    partialConsentNotice:
      "Based on fewer sources — turning on more sources can give a fuller view.",
    reasonsTitle: "Key signals found",
    schemesTitle: "Government & Micro-Credit Schemes",
    mayBeEligible: "May be eligible",
    notYetEligible: "Criteria not yet met",
    criteriaMet: "Criteria met",
    criteriaMissing: "Criteria needed",
    checklistTitle: "Your 90-Day Next-Step Checklist",
    effortLabels: { low: "Easy", medium: "Medium", high: "Takes effort" },
    smsTitle: "SMS-ready summary (<300 chars)",
    smsCharsLabel: "chars",
    copySms: "Copy SMS summary",
    copiedSms: "Copied!",
    sendToOfficerTitle: "Send it — Request Officer & Lender Review",
    lenderLabel: "Choose partner lender desk",
    sendItButton: "Send for Officer Review",
  },
  timeline: {
    title: "Application Status Timeline",
    subtitle: "Track each step from consent to officer decision.",
    emptyTitle: "No active referral yet",
    emptyBody: "Complete the 3 simple steps first to send a referral.",
    startJourney: "Start Guided Journey",
    officerReasonTitle: "Officer Written Reason",
    officerIdLabel: "Officer",
    decidedAtLabel: "Decided on",
    stageLabels: {
      submitted: "Submitted",
      consentRecorded: "Consent recorded",
      profileBuilt: "Cash-flow profile built",
      explained: "Simple explanation ready",
      sentToOfficer: "Sent to loan officer",
      decision: "Officer decision",
    },
  },
  withdraw: {
    buttonLabel: "Withdraw Consent",
    startFreshButton: "Start New Check",
  },
  errors: {
    genericTitle: "Something went wrong",
    retryButton: "Try Again",
  },
};

const UI_EXTRAS: Record<Lang, UiLocaleExtras> = {
  en: UI_EN,
  hi: UI_EN,
  or: UI_EN,
};

const loadedUiLocales = new Set<Lang>(["en"]);
const inflightUiLoads = new Map<Lang, Promise<void>>();

/**
 * Lazily loads UI locale strings for `hi` or `or` on demand.
 */
export async function ensureUiLocale(lang: Lang): Promise<void> {
  if (lang !== "hi" && lang !== "or") return;
  if (loadedUiLocales.has(lang)) return;

  const existing = inflightUiLoads.get(lang);
  if (existing) return existing;

  const promise = (async () => {
    try {
      if (lang === "hi") {
        const mod = await import("./ui-hi");
        UI_EXTRAS.hi = mod.UI_HI;
      } else {
        const mod = await import("./ui-or");
        UI_EXTRAS.or = mod.UI_OR;
      }
      loadedUiLocales.add(lang);
      notifyLocaleLoaded();
    } finally {
      inflightUiLoads.delete(lang);
    }
  })();

  inflightUiLoads.set(lang, promise);
  return promise;
}

/**
 * Preloads all UI locale chunks (useful for tests or eager warm-up).
 */
export async function preloadUiLocales(): Promise<void> {
  await Promise.all([ensureUiLocale("hi"), ensureUiLocale("or")]);
}

export function getUiExtras(lang: Lang): UiLocaleExtras {
  if (
    (lang === "hi" || lang === "or") &&
    !loadedUiLocales.has(lang) &&
    typeof window !== "undefined"
  ) {
    void ensureUiLocale(lang);
  }
  return UI_EXTRAS[lang] ?? UI_EN;
}

export {
  t,
  getReasonLabel,
  getStatusLabel,
  getBandLabel,
  getSyncLabel,
  formatSmsSummary,
  subscribeLocaleLoaded,
};
