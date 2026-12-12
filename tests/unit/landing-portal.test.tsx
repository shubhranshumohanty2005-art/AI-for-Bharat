// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@/lib/contracts";
import { getRedesignCopy, preloadRedesignLocales } from "@/lib/i18n/redesign";

beforeAll(async () => {
  await preloadRedesignLocales();
});

const mockReplace = vi.fn();
const mockPush = vi.fn();
const mockRefresh = vi.fn();
let mockPathname = "/dashboard/consent";
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement("a", { href, ...props }, children),
}));

vi.mock("@/components/ui/ThemeToggle", () => ({
  ThemeToggle: ({ lang }: { lang?: string }) =>
    React.createElement(
      "button",
      { type: "button", "data-testid": "theme-toggle", "data-lang": lang ?? "en" },
      "Theme"
    ),
}));

interface MockAuthState {
  user: { uid: string; email?: string | null; displayName?: string | null } | null;
  role: Role | null;
  profile: { role: Role; maskedRef?: string; preferredLang?: "en" | "hi" | "or" } | null;
  loading: boolean;
  error: string | null;
  needsProfileCompletion: boolean;
  pendingGoogleLink: null;
  clearPendingGoogleLink: () => void;
  googleRedirectResult: null;
  consumeGoogleRedirectResult: () => void;
  signIn: ReturnType<typeof vi.fn>;
  signInWithGoogle: ReturnType<typeof vi.fn>;
  signUp: ReturnType<typeof vi.fn>;
  signOut: ReturnType<typeof vi.fn>;
  sendPasswordReset: ReturnType<typeof vi.fn>;
  getIdToken: ReturnType<typeof vi.fn>;
  refreshProfile: ReturnType<typeof vi.fn>;
}

const mockSignOut = vi.fn(async () => {});

function makeAuthState(overrides: Partial<MockAuthState> = {}): MockAuthState {
  return {
    user: null,
    role: null,
    profile: null,
    loading: false,
    error: null,
    needsProfileCompletion: false,
    pendingGoogleLink: null,
    clearPendingGoogleLink: () => {},
    googleRedirectResult: null,
    consumeGoogleRedirectResult: () => {},
    signIn: vi.fn(),
    signInWithGoogle: vi.fn(),
    signUp: vi.fn(),
    signOut: mockSignOut,
    sendPasswordReset: vi.fn(),
    getIdToken: vi.fn(async () => null),
    refreshProfile: vi.fn(async () => null),
    ...overrides,
  };
}

let currentAuthState: MockAuthState = makeAuthState();

vi.mock("@/components/auth/AuthProvider", () => ({
  AUTH_SESSION_HINT_KEY: "creditsetu_auth_hint_v1",
  useAuth: () => currentAuthState,
  useOptionalAuth: () => currentAuthState,
}));

vi.mock("@/components/dashboard/BorrowerContext", () => ({
  BorrowerProvider: ({ children }: { children: React.ReactNode }) =>
    React.createElement("div", { "data-testid": "borrower-provider" }, children),
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
  DashboardShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement("div", { "data-testid": "dashboard-shell" }, children),
}));

vi.mock("@/app/officer/_components/OfficerShell", () => ({
  OfficerShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement("div", { "data-testid": "officer-shell" }, children),
}));

import { LandingPage } from "@/components/marketing/LandingPage";
import {
  OfficerLoginCard,
  resolveSafeStaffRedirect,
} from "@/app/officer/_components/OfficerLoginCard";
import DashboardLayout from "@/app/dashboard/layout";
import OfficerDashboardPage from "@/app/officer/dashboard/page";
import AdminDashboardPage from "@/app/admin/dashboard/page";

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
  mockReplace.mockReset();
  mockPush.mockReset();
  mockRefresh.mockReset();
  mockSignOut.mockReset();
  mockPathname = "/dashboard/consent";
  mockSearchParams = new URLSearchParams();
  currentAuthState = makeAuthState();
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

describe("LandingPage auth-aware entry points and portals", () => {
  it("renders signed-out entry points and staff portals with zero /dashboard links", () => {
    currentAuthState = makeAuthState({ user: null, loading: false });
    const el = render(React.createElement(LandingPage));

    const links = Array.from(el.querySelectorAll("a"));
    const hrefs = links.map((a) => a.getAttribute("href"));

    expect(hrefs).not.toContain("/dashboard");
    expect(hrefs.some((h) => h === "/login")).toBe(true);
    expect(hrefs.some((h) => h === "/register")).toBe(true);
    expect(hrefs.some((h) => h === "/officer/login")).toBe(true);
    expect(hrefs.some((h) => h === "/officer/login?role=admin")).toBe(true);

    expect(el.textContent).toContain("Borrower Sign In");
    expect(el.textContent).toContain("Create Account");
    expect(el.textContent).toContain("Officer Portal — Sign In");
    expect(el.textContent).toContain("Admin Portal — Sign In");
  });

  it("renders loading skeletons without flicker when auth is loading", () => {
    currentAuthState = makeAuthState({ user: null, loading: true });
    const el = render(React.createElement(LandingPage));

    expect(el.querySelector('[data-testid="header-auth-skeleton"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="hero-auth-skeleton"]')).not.toBeNull();

    const header = el.querySelector("header");
    expect(header?.textContent).not.toContain("Borrower Sign In");
    expect(header?.textContent).not.toContain("Go to my dashboard");
    expect(header?.textContent).not.toContain("Sign out");
  });

  it.each<{
    role: Role;
    expectedHref: string;
    expectedLabel: string;
  }>([
    {
      role: "user",
      expectedHref: "/dashboard",
      expectedLabel: "Go to my dashboard",
    },
    {
      role: "officer",
      expectedHref: "/officer/dashboard",
      expectedLabel: "Officer dashboard",
    },
    {
      role: "admin",
      expectedHref: "/admin/dashboard",
      expectedLabel: "Admin dashboard",
    },
  ])(
    "renders role-aware dashboard CTA and Sign out for signed-in $role",
    ({ role, expectedHref, expectedLabel }) => {
      currentAuthState = makeAuthState({
        user: { uid: `uid-${role}`, email: `${role}@example.org` },
        role,
        profile: { role },
        loading: false,
      });

      const el = render(React.createElement(LandingPage));
      const header = el.querySelector("header");
      expect(header).not.toBeNull();

      const headerDashboardLinks = Array.from(
        header!.querySelectorAll(`a[href="${expectedHref}"]`)
      );
      expect(headerDashboardLinks.length).toBe(1);
      expect(headerDashboardLinks[0]?.textContent).toContain(expectedLabel);

      const hero = el.querySelector("section#home");
      expect(hero).not.toBeNull();
      const heroDashboardLinks = Array.from(
        hero!.querySelectorAll(`a[href="${expectedHref}"]`)
      );
      expect(heroDashboardLinks.length).toBe(1);

      expect(header!.textContent).not.toContain("Borrower Sign In");
      expect(header!.textContent).not.toContain("Create Account");

      const signOutBtn = Array.from(header!.querySelectorAll("button")).find(
        (b) => b.textContent?.includes("Sign out")
      );
      expect(signOutBtn).toBeDefined();
      click(signOutBtn);
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    }
  );

  it("renders trilingual strings for en, hi, and or", () => {
    currentAuthState = makeAuthState({ user: null, loading: false });
    const el = render(React.createElement(LandingPage));

    const switchLang = (label: string) => {
      const btn = Array.from(el.querySelectorAll("button")).find(
        (b) => b.textContent?.trim() === label
      );
      click(btn);
    };

    const enCopy = getRedesignCopy("en");
    expect(el.textContent).toContain(enCopy.nav.borrowerSignIn);
    expect(el.textContent).toContain(enCopy.portals.officerTitle);
    expect(el.textContent).toContain(enCopy.portals.adminTitle);

    switchLang("हिंदी");
    const hiCopy = getRedesignCopy("hi");
    expect(el.textContent).toContain(hiCopy.nav.borrowerSignIn);
    expect(el.textContent).toContain(hiCopy.nav.createAccount);
    expect(el.textContent).toContain(hiCopy.portals.officerTitle);
    expect(el.textContent).toContain(hiCopy.portals.adminTitle);

    switchLang("ଓଡ଼ିଆ");
    const orCopy = getRedesignCopy("or");
    expect(el.textContent).toContain(orCopy.nav.borrowerSignIn);
    expect(el.textContent).toContain(orCopy.nav.createAccount);
    expect(el.textContent).toContain(orCopy.portals.officerTitle);
    expect(el.textContent).toContain(orCopy.portals.adminTitle);
  });
});

describe("Staff portal login variants and safe next redirects", () => {
  it("renders distinct Officer vs Admin portal headings", () => {
    const officerEl = render(
      React.createElement(OfficerLoginCard, {
        portalRole: "officer",
        onSignedIn: () => {},
      })
    );
    expect(officerEl.textContent).toContain("Officer Portal — Sign In");

    act(() => {
      root?.unmount();
      root = null;
    });

    const adminEl = render(
      React.createElement(OfficerLoginCard, {
        portalRole: "admin",
        onSignedIn: () => {},
      })
    );
    expect(adminEl.textContent).toContain("Admin Portal — Sign In");
  });

  it("enforces relative path and role boundaries in resolveSafeStaffRedirect", () => {
    expect(resolveSafeStaffRedirect("/officer/cases/abc", "officer")).toBe(
      "/officer/cases/abc"
    );
    expect(resolveSafeStaffRedirect("/admin/audit", "officer")).toBe(
      "/officer/dashboard"
    );
    expect(resolveSafeStaffRedirect("/admin/audit", "admin")).toBe(
      "/admin/audit"
    );
    expect(resolveSafeStaffRedirect("https://evil.example", "admin")).toBe(
      "/admin/dashboard"
    );
    expect(resolveSafeStaffRedirect("//evil.example", "officer")).toBe(
      "/officer/dashboard"
    );
  });
});

describe("Protected route redirects when signed out", () => {
  it("redirects signed-out visitor from DashboardLayout to /login?next=...", () => {
    mockPathname = "/dashboard/consent";
    currentAuthState = makeAuthState({ user: null, loading: false });

    const el = render(
      React.createElement(
        DashboardLayout,
        null,
        React.createElement("div", null, "Protected Borrower Content")
      )
    );

    expect(mockReplace).toHaveBeenCalledWith(
      "/login?next=%2Fdashboard%2Fconsent"
    );
    expect(el.textContent).not.toContain("Protected Borrower Content");
  });

  it("redirects signed-out visitor from OfficerDashboardPage to /officer/login?next=/officer/dashboard", () => {
    currentAuthState = makeAuthState({ user: null, loading: false });

    const el = render(React.createElement(OfficerDashboardPage));

    expect(mockReplace).toHaveBeenCalledWith(
      "/officer/login?next=/officer/dashboard"
    );
    expect(el.textContent).not.toContain("Officer Overview & Referral Management");
  });

  it("redirects signed-out visitor from AdminDashboardPage to /officer/login?role=admin&next=/admin/dashboard", () => {
    currentAuthState = makeAuthState({ user: null, loading: false });

    const el = render(React.createElement(AdminDashboardPage));

    expect(mockReplace).toHaveBeenCalledWith(
      "/officer/login?role=admin&next=/admin/dashboard"
    );
    expect(el.textContent).not.toContain("Admin Operations & Compliance Dashboard");
  });
});
