// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { preloadAllLocales } from "@/lib/i18n";
import { preloadUiLocales } from "@/lib/i18n/ui";

beforeAll(async () => {
  await Promise.all([preloadAllLocales(), preloadUiLocales()]);
});

vi.mock("firebase/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  getApp: () => ({ name: "[DEFAULT]" }),
  initializeApp: () => ({ name: "[DEFAULT]" }),
}));

vi.mock("firebase/auth", () => {
  const mockUser = {
    uid: "user-test-1",
    email: "test-user@example.test",
    displayName: "Ramesh Nayak",
    getIdToken: async () => "mock-client-id-token",
    getIdTokenResult: async () => ({ claims: { role: "user" } }),
  };
  const mockAuth = { currentUser: mockUser };
  class MockGoogleAuthProvider {
    addScope() {}
    setCustomParameters() {}
    static credentialFromError() {
      return null;
    }
  }
  return {
    GoogleAuthProvider: MockGoogleAuthProvider,
    getAuth: () => mockAuth,
    connectAuthEmulator: () => {},
    onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
      cb(mockUser);
      return () => {};
    },
    onIdTokenChanged: (_auth: unknown, cb: (user: unknown) => void) => {
      cb(mockUser);
      return () => {};
    },
    signInWithEmailAndPassword: async () => ({ user: mockUser }),
    signInWithPopup: async () => ({ user: mockUser }),
    signInWithRedirect: async () => {},
    getRedirectResult: async () => null,
    getAdditionalUserInfo: () => ({ isNewUser: false }),
    linkWithCredential: async () => ({ user: mockUser }),
    fetchSignInMethodsForEmail: async () => ["password"],
    createUserWithEmailAndPassword: async () => ({ user: mockUser }),
    updateProfile: async () => {},
    sendPasswordResetEmail: async () => {},
    signOut: async () => {},
  };
});

vi.mock("firebase/firestore", () => ({
  getFirestore: () => ({}),
  connectFirestoreEmulator: () => {},
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement("a", { href, ...props }, children),
}));
import { PERSONAS } from "@/data/personas";
import "@/lib/firebase/client";
import { buildTemplateExplanation } from "@/lib/ai/templates";
import { type UserJourneyApi } from "@/lib/api/userClient";
import {
  LANGS,
  ReasonCode,
  type CaseSummary,
  type Consent,
  type SchemeMatch,
} from "@/lib/contracts";
import { createTestSeedDataset } from "../fixtures/emulator-seed";
import { formatSmsSummary, getUiExtras, t } from "@/lib/i18n/ui";
import { buildProfileFromPersona } from "@/lib/scoring/engine";
import { AppShell } from "@/components/user/AppShell";
import { ConsentScreen } from "@/components/user/ConsentScreen";
import { SayItScreen } from "@/components/user/SayItScreen";
import { CheckItScreen } from "@/components/user/CheckItScreen";
import { ResultScreen } from "@/components/user/ResultScreen";
import { TimelineView } from "@/components/user/TimelineView";
import { UserJourneyApp } from "@/components/user/UserJourneyApp";
import { WithdrawConsentModal } from "@/components/user/WithdrawConsentModal";
import { LandingAssistantModal } from "@/components/marketing/LandingAssistantModal";
import {
  getFocusableElements,
  useFocusTrap,
} from "@/lib/a11y/useFocusTrap";

const h = React.createElement;

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

function render(node: React.ReactElement): HTMLDivElement {
  container = document.createElement("div");
  document.body.appendChild(container);
  act(() => {
    root = createRoot(container);
    root.render(node);
  });
  return container;
}

function click(el: Element | null | undefined): void {
  if (!el) throw new Error("Expected element to click");
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function setInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  act(() => {
    setter?.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function ensureLocalStorage(): void {
  const existing = (window as unknown as { localStorage?: Storage }).localStorage;
  if (existing && typeof existing.clear === "function") {
    existing.clear();
    return;
  }
  const map = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: memoryStorage,
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: memoryStorage,
  });
}

beforeEach(() => {
  ensureLocalStorage();
});

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
});

describe("CreditSetu Lite real i18n, personas, and SMS invariants", () => {
  it("removes components/mocks completely", () => {
    expect(fs.existsSync(path.resolve(process.cwd(), "components/mocks"))).toBe(
      false
    );
  });

  it("provides complete translations, disclaimers, jargon, and prompt chips for en, hi, or", () => {
    for (const lang of LANGS) {
      const ui = getUiExtras(lang);
      expect(ui.syntheticBadge.length).toBeGreaterThan(2);
      expect(ui.syntheticDisclaimer.length).toBeGreaterThan(10);
      expect(ui.sayIt.examples.length).toBeGreaterThanOrEqual(3);
      expect(t(lang, "jargon.utilisation").length).toBeGreaterThan(10);
      expect(t(lang, "jargon.bureau").length).toBeGreaterThan(10);
      expect(t(lang, "jargon.secured_loan").length).toBeGreaterThan(10);
      expect(t(lang, "jargon.thin_file").length).toBeGreaterThan(10);
      expect(t(lang, "consent.retentionText", { days: 90 })).toMatch(/90/);
    }
  });

  it("exposes all 8 synthetic personas including inconsistent-data for F5 and keeps SMS <= 300 chars", () => {
    expect(PERSONAS).toHaveLength(8);
    expect(PERSONAS.some((p) => p.ref === "inconsistent-data")).toBe(true);

    for (const persona of PERSONAS) {
      const profile = buildProfileFromPersona("user-test-1", persona.ref, [
        "upi_summary",
        "ledger",
        "bill_payments",
      ]);
      for (const lang of LANGS) {
        const exp = buildTemplateExplanation(profile, lang, "Why?");
        expect(exp.smsSummary).toBeDefined();
        expect(exp.smsSummary!.length).toBeLessThanOrEqual(300);
        const sms = formatSmsSummary(lang, {
          caseId: "33333333-3333-4333-8333-333333333301",
          band: profile.band,
          score: profile.score,
          status: "PROFILE_BUILT",
        });
        expect(sms.length).toBeLessThanOrEqual(300);
      }
    }
  });
});

describe("Accessibility, touch targets, and core screen invariants", () => {
  it("removes placeholder app/page.tsx so app/(user)/page.tsx owns /", () => {
    const rootPage = path.resolve(process.cwd(), "app/page.tsx");
    const userPage = path.resolve(process.cwd(), "app/(user)/page.tsx");
    const timelinePage = path.resolve(
      process.cwd(),
      "app/(user)/timeline/page.tsx"
    );
    expect(fs.existsSync(rootPage)).toBe(false);
    expect(fs.existsSync(userPage)).toBe(true);
    expect(fs.existsSync(timelinePage)).toBe(true);
  });

  it("renders persistent language switcher, aria-live sync pill, and Assisted Mode banner in AppShell", () => {
    const el = render(
      h(
        AppShell,
        {
          lang: "en",
          onLangChange: () => {},
          syncStatus: "saved-offline",
          onRetrySync: () => {},
          assistedSession: {
            active: true,
            helperId: "CSC-OD-104",
            centreCode: "OD-CTC-104",
            startedAt: new Date().toISOString(),
          },
          onEndAssistedSession: () => {},
          hasActiveConsent: true,
          onRequestWithdraw: () => {},
          children: h("div", null, "Body"),
        }
      )
    );

    const text = el.textContent ?? "";
    expect(text).toContain("English");
    expect(text).toContain("हिन्दी");
    expect(text).toContain("ଓଡ଼ିଆ");
    expect(text).toContain("Saved on phone, will send when network returns");
    expect(text).toContain("Assisted by CSC-OD-104");
    expect(text).toContain("End assisted mode");
    expect(text).toContain("SYNTHETIC DATA");
    expect(el.querySelector('[aria-live="polite"]')).not.toBeNull();
  });

  it("renders ConsentScreen with granular switches, validity window, and zero-scope guard", () => {
    let submitted = false;
    const el = render(
      h(ConsentScreen, {
        lang: "en",
        assistedActive: false,
        onConsentSubmit: () => {
          submitted = true;
        },
      })
    );

    const switches = el.querySelectorAll('[role="switch"]');
    expect(switches.length).toBe(4);
    expect(el.textContent).toContain("Listen");
    expect(el.textContent).toContain("Valid for 90 days");

    click(switches[0]);
    click(switches[1]);
    click(switches[2]);

    const agreeBtn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("I agree & continue")
    );
    click(agreeBtn);
    expect(submitted).toBe(false);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      "at least one data source"
    );
  });

  it("renders SayItScreen with >=64px mic button, reduced-motion safety, and F6 speech fallback", () => {
    const el = render(
      h(SayItScreen, {
        lang: "or",
        onSubmitQuery: () => {},
      })
    );

    const micBtn = el.querySelector('button[aria-label*="ଟ୍ୟାପ୍"]');
    expect(micBtn).not.toBeNull();
    expect(micBtn?.className).toContain("min-h-[64px]");
    expect(micBtn?.className).toContain("min-w-[64px]");
    expect(el.textContent).toContain("ମୋତେ ଲୋନ୍ କାହିଁକି ମିଳିଲା ନାହିଁ?");

    const fallbackTestBtn = Array.from(el.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("ଭଏସ୍ ଫଲବ୍ୟାକ୍")
    );
    click(fallbackTestBtn);
    expect(el.textContent).toContain("ସିଧାସଳଖ ଭଏସ୍");
  });

  it("renders CheckItScreen with speed toggle, jargon explainers, and human officer escalation notice", () => {
    const profile = buildProfileFromPersona("user-test-3", "inconsistent-data", [
      "upi_summary",
    ]);
    const exp = buildTemplateExplanation(profile, "en", "Why did I not get a loan?");

    const el = render(
      h(CheckItScreen, {
        lang: "en",
        userQuery: "Why did I not get a loan?",
        profile,
        explanation: exp,
        onSeeResult: () => {},
        onBackToSayIt: () => {},
      })
    );

    const text = el.textContent ?? "";
    expect(text).toContain("A human officer will review this");
    expect(text).toContain("0.8x");
    expect(text).toContain("1.0x");
    expect(text).toContain("1.2x");
    expect(text).toContain("Utilisation");
    expect(text).toContain("Credit Bureau");
    expect(text).toContain("Secured Loan");
    expect(text).toContain("Thin File");
  });

  it("renders ResultScreen with radial gauge, synthetic disclaimer, partial-source notice, schemes, and SMS copy", () => {
    const profile = buildProfileFromPersona("user-test-1", "veg-vendor", [
      "upi_summary",
      "bill_payments",
    ]);
    const exp = buildTemplateExplanation(profile, "en", "What is my readiness?");
    const schemes: SchemeMatch[] = [
      {
        id: "pm-svanidhi-style",
        name: "PM SVANidhi-Style Micro-Vendor Working Capital (Synthetic)",
        eligible: true,
        mayBeEligibleLabel: "May be eligible",
        criteriaMet: ["Street vendor occupation"],
        criteriaMissing: [],
        synthetic: true,
      },
    ];

    const el = render(
      h(ResultScreen, {
        lang: "en",
        caseId: "33333333-3333-4333-8333-333333333301",
        profile,
        explanation: exp,
        schemes,
        onSendForOfficerReview: () => {},
      })
    );

    const text = el.textContent ?? "";
    expect(
      el.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")
    ).toBe(String(profile.score));
    expect(text).toContain(profile.band!);
    expect(text).toContain("SYNTHETIC DATA");
    expect(text).toContain(
      "Illustrative Cash-Flow Readiness — NOT a real CIBIL score"
    );
    expect(text).toContain("Based on fewer sources");
    expect(text).toContain("PM SVANidhi-Style");
    expect(text).toContain("Send for Officer Review");
  });

  it("renders TimelineView with officer written reason when decided", () => {
    const seed = createTestSeedDataset();
    const approvedCase = seed.cases.find((c) => c.status === "APPROVED")!;
    const approvedRef = seed.referrals.find((r) => r.caseId === approvedCase.id)!;
    const summary: CaseSummary = {
      id: approvedCase.id,
      userId: approvedCase.userId,
      maskedUserRef: "usr_***d1",
      consentId: approvedCase.consentId,
      personaRef: approvedCase.personaRef,
      lang: approvedCase.lang,
      status: approvedCase.status,
      userQuery: approvedCase.userQuery,
      helperId: approvedCase.helperId,
      assistedMode: approvedCase.assistedMode,
      profile: null,
      explanation: approvedCase.explanation,
      referral: approvedRef,
      timeline: approvedCase.timeline,
      aiTier: approvedCase.aiTier,
      confidence: approvedCase.confidence,
      needsHuman: approvedCase.needsHuman,
      escalationReason: approvedCase.escalationReason,
      slaDueAt: approvedCase.slaDueAt,
      slaBreached: approvedCase.slaBreached,
      createdAt: approvedCase.createdAt,
      updatedAt: approvedCase.updatedAt,
    };

    const el = render(
      h(TimelineView, {
        lang: "en",
        caseSummary: summary,
      })
    );

    const text = el.textContent ?? "";
    expect(text).toContain("Officer Written Reason");
    expect(text).toContain(approvedRef.reason!);
  });

  it("completes full guided journey and withdraw consent confirmation flow against real scoring & templates", async () => {
    const now = new Date().toISOString();
    const testApi: UserJourneyApi = {
      async createConsent(input) {
        const consent: Consent = {
          id: "11111111-1111-4111-8111-111111111199",
          userId: input.userId,
          scopes: input.scopes,
          purpose: "Test consent",
          validFrom: now,
          validTo: now,
          status: "ACTIVE",
          lang: input.lang,
          helperId: input.helperId ?? null,
        };
        return { consent, caseId: "33333333-3333-4333-8333-333333333399" };
      },
      async buildProfileAndExplain(input) {
        const profile = buildProfileFromPersona(
          input.consent.userId,
          input.personaRef,
          input.consent.scopes
        );
        const explanation = buildTemplateExplanation(
          profile,
          input.lang,
          input.userQuery
        );
        const caseSummary: CaseSummary = {
          id: input.caseId,
          userId: input.consent.userId,
          maskedUserRef: "usr_***d1",
          consentId: input.consent.id,
          personaRef: input.personaRef,
          lang: input.lang,
          status: "EXPLAINED",
          userQuery: input.userQuery,
          assistedMode: false,
          profile,
          explanation,
          referral: null,
          timeline: [{ status: "EXPLAINED", at: now }],
          aiTier: "template",
          confidence: explanation.confidence,
          needsHuman: explanation.needs_human,
          slaDueAt: now,
          slaBreached: false,
          createdAt: now,
          updatedAt: now,
        };
        return {
          profile,
          explanation,
          schemes: [
            {
              id: "mudra-shishu-style",
              name: "Mudra-Style Micro-Enterprise Shishu Loan (Synthetic)",
              eligible: true,
              mayBeEligibleLabel: "May be eligible",
              criteriaMet: ["Active cashflow"],
              criteriaMissing: [],
              synthetic: true,
            },
          ],
          caseSummary,
        };
      },
      async submitReferral({ caseSummary, lenderRef }) {
        return {
          referral: {
            id: "44444444-4444-4444-8444-444444444499",
            caseId: caseSummary.id,
            lenderRef,
            status: "NEEDS_OFFICER",
          },
          caseSummary: { ...caseSummary, status: "NEEDS_OFFICER" },
        };
      },
      async withdrawConsent() {
        return { withdrawn: true };
      },
      async listCases() {
        return [];
      },
    };

    const el = render(h(UserJourneyApp, { api: testApi }));

    // Verify all 8 personas are rendered on WelcomeScreen and no demo button remains
    expect(el.textContent).toContain("Short-Tenure Drill Applicant (Synthetic)");
    expect(el.textContent).toContain("Ramesh Nayak (Synthetic)");
    expect(el.textContent).not.toMatch(/Quick Demo|Demo User/i);

    const emailInput = el.querySelector("#welcome-email-input") as HTMLInputElement;
    const pwInput = el.querySelector("#welcome-password-input") as HTMLInputElement;
    expect(emailInput).not.toBeNull();
    expect(pwInput).not.toBeNull();
    setInputValue(emailInput, "test-user@example.test");
    setInputValue(pwInput, "CreditSetuTest#2026");

    async function flushDynamic() {
      for (let i = 0; i < 6; i += 1) {
        await act(async () => {
          await vi.dynamicImportSettled();
          await new Promise((r) => setTimeout(r, 10));
        });
      }
    }

    const signInForm = emailInput.closest("form");
    await act(async () => {
      signInForm?.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    });
    await flushDynamic();

    expect(el.querySelector('[role="alert"]')?.textContent ?? null).toBeNull();
    const agreeBtn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("I agree & continue")
    );
    expect(agreeBtn, `buttons: ${Array.from(el.querySelectorAll("button")).map((b) => b.textContent).join(" | ")}`).toBeDefined();
    await act(async () => {
      agreeBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await flushDynamic();

    const textarea = el.querySelector(
      "#sayit-query-input"
    ) as HTMLTextAreaElement;
    expect(textarea).not.toBeNull();
    setInputValue(textarea, "Why was my loan rejected?");

    const checkBtn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Check my readiness")
    );
    await act(async () => {
      checkBtn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await flushDynamic();

    expect(el.textContent).toContain("Check it — Simple Explanation");
    const resultBtn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("See Readiness & Next Steps")
    );
    click(resultBtn);
    await flushDynamic();
    expect(el.textContent).toContain("Your Cash-Flow Readiness & Plan");

    const withdrawBtn = Array.from(el.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Withdraw Consent")
    );
    click(withdrawBtn);
    await flushDynamic();
    expect(el.querySelector('[role="dialog"]')).not.toBeNull();

    const confirmWithdraw = Array.from(el.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Yes, withdraw consent")
    );
    await act(async () => {
      confirmWithdraw?.dispatchEvent(
        new MouseEvent("click", { bubbles: true })
      );
    });
    await flushDynamic();
    expect(el.textContent).toContain("Consent withdrawn");
    expect(ReasonCode.INSUFFICIENT_DATA).toBe("INSUFFICIENT_DATA");
  });
});


function pressKey(
  key: string,
  init: KeyboardEventInit = {}
): void {
  act(() => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      })
    );
  });
}

function FocusTrapHarness({ open }: { open: boolean }) {
  const dialogRef = useFocusTrap<HTMLDivElement>({
    active: open,
    onEscape: () => {},
    initialFocus: "[data-autofocus]",
  });

  return h(
    "div",
    null,
    h("button", { id: "outside-trigger", type: "button" }, "Open dialog"),
    open
      ? h(
          "div",
          {
            ref: dialogRef,
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": "harness-dialog-title",
          },
          h(
            "h2",
            { id: "harness-dialog-title" },
            "Focus trap harness"
          ),
          h("button", { id: "dialog-first", type: "button" }, "First action"),
          h(
            "button",
            { id: "dialog-last", type: "button", "data-autofocus": true },
            "Last action"
          )
        )
      : null
  );
}

describe("Keyboard focus traps and ARIA modal semantics", () => {
  it("cycles Tab and Shift+Tab inside the active dialog and restores focus on close", () => {
    const el = render(h(FocusTrapHarness, { open: false }));
    const trigger = el.querySelector("#outside-trigger") as HTMLElement;
    act(() => trigger.focus());
    expect(document.activeElement).toBe(trigger);

    act(() => {
      root?.render(h(FocusTrapHarness, { open: true }));
    });
    expect(document.activeElement?.id).toBe("dialog-last");

    pressKey("Tab");
    expect(document.activeElement?.id).toBe("dialog-first");

    pressKey("Tab", { shiftKey: true });
    expect(document.activeElement?.id).toBe("dialog-last");

    act(() => {
      root?.render(h(FocusTrapHarness, { open: false }));
    });
    expect(document.activeElement).toBe(trigger);
  });

  it("filters non-focusable elements from the trap boundary", () => {
    const el = render(
      h(
        "div",
        { id: "focusable-boundary" },
        h("button", { id: "enabled-button", type: "button" }, "Enabled"),
        h("button", { id: "disabled-button", type: "button", disabled: true }, "Disabled"),
        h("input", { id: "hidden-input", type: "hidden" }),
        h("div", { id: "aria-hidden-item", tabIndex: 0, "aria-hidden": "true" }, "Hidden"),
        h("a", { id: "tabindex-minus-one", href: "#", tabIndex: -1 }, "Skipped link"),
        h("a", { id: "enabled-link", href: "#" }, "Enabled link")
      )
    );

    const focusable = getFocusableElements(el.firstElementChild as HTMLElement);
    const ids = focusable.map((item) => item.id);
    expect(ids).toEqual(["enabled-button", "enabled-link"]);
  });

  it("renders the withdrawal dialog with labelled modal semantics, trapped focus, Escape close, and 48px targets", () => {
    let cancelCount = 0;
    const el = render(
      h(WithdrawConsentModal, {
        lang: "en",
        open: true,
        onConfirm: () => {},
        onCancel: () => {
          cancelCount += 1;
        },
      })
    );

    const dialog = el.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-labelledby")).toBe("withdraw-modal-title");
    expect(dialog.getAttribute("aria-describedby")).toBe("withdraw-modal-description");
    expect(el.querySelector("#withdraw-modal-title")?.textContent).toContain(
      "Withdraw consent"
    );

    const focusable = getFocusableElements(dialog);
    expect(focusable).toHaveLength(2);
    expect(document.activeElement?.hasAttribute("data-autofocus")).toBe(true);

    const firstWithdrawControl = focusable[0]!;
    const lastWithdrawControl = focusable[focusable.length - 1]!;

    lastWithdrawControl.focus();
    pressKey("Tab");
    expect(document.activeElement).toBe(firstWithdrawControl);

    firstWithdrawControl.focus();
    pressKey("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(lastWithdrawControl);

    for (const button of Array.from(dialog.querySelectorAll("button"))) {
      expect(button.className).toContain("min-h-touch");
      expect(button.className).toContain("min-w-touch");
    }

    pressKey("Escape");
    expect(cancelCount).toBe(1);
  });

  it("renders the landing assistant as a labelled modal, closes on Escape, and cycles keyboard focus", () => {
    let closeCount = 0;
    const el = render(
      h(LandingAssistantModal, {
        lang: "en",
        isSignedIn: false,
        ctaHref: "/register",
        ctaLabel: "Continue",
        onClose: () => {
          closeCount += 1;
        },
      })
    );

    const dialog = el.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-labelledby")).toBe("landing-assistant-title");
    expect(el.querySelector("#landing-assistant-title")?.textContent).toContain(
      "Interactive AI Explainer Preview"
    );

    const focusable = getFocusableElements(dialog);
    expect(focusable.length).toBeGreaterThanOrEqual(4);
    for (const control of focusable) {
      expect(control.className).toContain("min-h-touch");
    }

    const firstAssistantControl = focusable[0]!;
    const lastAssistantControl = focusable[focusable.length - 1]!;

    lastAssistantControl.focus();
    pressKey("Tab");
    expect(document.activeElement).toBe(firstAssistantControl);

    firstAssistantControl.focus();
    pressKey("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(lastAssistantControl);

    pressKey("Escape");
    expect(closeCount).toBe(1);
  });

  it("keeps every dialog across borrower, officer, and admin route files on modal semantics and the shared focus trap", () => {
    const roots = [
      path.resolve(process.cwd(), "app"),
      path.resolve(process.cwd(), "components"),
    ];

    function collectTsxFiles(dir: string): string[] {
      return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return collectTsxFiles(full);
        return entry.isFile() && full.endsWith(".tsx") ? [full] : [];
      });
    }

    const dialogFiles = roots
      .flatMap(collectTsxFiles)
      .filter((file) => fs.readFileSync(file, "utf8").includes('role="dialog"'));

    expect(dialogFiles.length).toBeGreaterThanOrEqual(6);
    for (const file of dialogFiles) {
      const source = fs.readFileSync(file, "utf8");
      expect(source, file).toContain('aria-modal="true"');
      expect(source, file).toMatch(/aria-(labelledby|label)=/);
      expect(source, file).toContain("useFocusTrap");
    }
  });
});
