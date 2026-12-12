// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
  THEME_COOKIE_NAME,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  ThemeProvider,
  useOptionalTheme,
  useTheme,
} from "@/components/ui/ThemeProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getRedesignCopy, preloadRedesignLocales } from "@/lib/i18n/redesign";

beforeAll(async () => {
  await preloadRedesignLocales();
});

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

function createMockMatchMedia(initialDark = false) {
  let matches = initialDark;
  const listeners = new Set<(e: MediaQueryListEvent) => void>();

  const mql = {
    get matches() {
      return matches;
    },
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: vi.fn(
      (_event: string, cb: (e: MediaQueryListEvent) => void) => {
        listeners.add(cb);
      }
    ),
    removeEventListener: vi.fn(
      (_event: string, cb: (e: MediaQueryListEvent) => void) => {
        listeners.delete(cb);
      }
    ),
    addListener: vi.fn((cb: (e: MediaQueryListEvent) => void) => {
      listeners.add(cb);
    }),
    removeListener: vi.fn((cb: (e: MediaQueryListEvent) => void) => {
      listeners.delete(cb);
    }),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;

  const setDark = (nextDark: boolean) => {
    matches = nextDark;
    const evt = { matches: nextDark, media: mql.media } as MediaQueryListEvent;
    for (const cb of listeners) {
      act(() => {
        cb(evt);
      });
    }
  };

  const matchMediaMock = vi.fn().mockImplementation(() => mql);
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: matchMediaMock,
  });

  return { setDark, matchMediaMock };
}

function resetStorageAndDom() {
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

  // Clear cookie
  document.cookie = `${THEME_COOKIE_NAME}=; path=/; max-age=0`;
  delete document.documentElement.dataset.theme;
  document.documentElement.style.colorScheme = "";

  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", THEME_COLOR_LIGHT);
}

beforeEach(() => {
  resetStorageAndDom();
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

describe("ThemeProvider, ThemeToggle, and FOUC script", () => {
  it("useOptionalTheme returns null outside provider and useTheme throws", () => {
    let optionalResult: ReturnType<typeof useOptionalTheme> | undefined;
    function ProbeOptional() {
      optionalResult = useOptionalTheme();
      return h("span", null, "ok");
    }
    render(h(ProbeOptional));
    expect(optionalResult).toBeNull();

    function ProbeStrict() {
      useTheme();
      return h("span", null, "ok");
    }
    expect(() => render(h(ProbeStrict))).toThrow(/ThemeProvider/);
  });

  it("defaults to system preference and reacts to matchMedia changes", () => {
    const { setDark } = createMockMatchMedia(false);

    let snapshot: { preference: string; resolvedTheme: string } | null = null;
    function Inspector() {
      const ctx = useTheme();
      snapshot = { preference: ctx.preference, resolvedTheme: ctx.resolvedTheme };
      return h("div", null, `${ctx.preference}:${ctx.resolvedTheme}`);
    }

    render(h(ThemeProvider, null, h(Inspector)));
    expect(snapshot).toEqual({ preference: "system", resolvedTheme: "light" });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(
      document
        .querySelector('meta[name="theme-color"]')
        ?.getAttribute("content")
    ).toBe(THEME_COLOR_LIGHT);

    setDark(true);
    expect(snapshot).toEqual({ preference: "system", resolvedTheme: "dark" });
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(
      document
        .querySelector('meta[name="theme-color"]')
        ?.getAttribute("content")
    ).toBe(THEME_COLOR_DARK);
  });

  it("reads stored localStorage preference and syncs DOM, storage, and cookie", () => {
    createMockMatchMedia(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");

    function Reader() {
      const ctx = useTheme();
      return h("span", null, `${ctx.preference}:${ctx.resolvedTheme}`);
    }

    const el = render(h(ThemeProvider, null, h(Reader)));
    expect(el.textContent).toBe("dark:dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(document.cookie).toContain(`${THEME_COOKIE_NAME}=dark`);
  });

  it("falls back to cookie when localStorage is empty", () => {
    createMockMatchMedia(true);
    document.cookie = `${THEME_COOKIE_NAME}=light; path=/`;

    function Reader() {
      const ctx = useTheme();
      return h("span", null, `${ctx.preference}:${ctx.resolvedTheme}`);
    }

    const el = render(h(ThemeProvider, null, h(Reader)));
    expect(el.textContent).toBe("light:light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("ThemeToggle cycles light -> dark -> system -> light with accessible attributes and i18n labels", () => {
    createMockMatchMedia(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    const el = render(
      h(ThemeProvider, null, h(ThemeToggle, { lang: "hi" }))
    );

    const btn = el.querySelector("button")!;
    const hiCopy = getRedesignCopy("hi").theme;
    expect(btn.type).toBe("button");
    expect(btn.className).toContain("min-h-[44px]");
    expect(btn.className).toContain("min-w-[44px]");
    expect(btn.getAttribute("title")).toBe(hiCopy.toggleTooltip);
    expect(btn.getAttribute("aria-label")).toContain(hiCopy.light);
    expect(btn.textContent).toContain(hiCopy.light);

    click(btn);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.cookie).toContain(`${THEME_COOKIE_NAME}=dark`);
    expect(btn.textContent).toContain(hiCopy.dark);

    click(btn);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    expect(btn.textContent).toContain(hiCopy.system);
    expect(document.documentElement.dataset.theme).toBe("light");

    click(btn);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(btn.textContent).toContain(hiCopy.light);
  });

  it("ThemeToggle works safely outside ThemeProvider", () => {
    createMockMatchMedia(false);
    const el = render(h(ThemeToggle, { lang: "en", compact: true }));
    const btn = el.querySelector("button")!;
    expect(btn).not.toBeNull();
    expect(btn.getAttribute("data-theme-pref")).toBe("system");
    click(btn);
    expect(btn.getAttribute("data-theme-pref")).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    click(btn);
    expect(btn.getAttribute("data-theme-pref")).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("THEME_INIT_SCRIPT synchronously sets data-theme, colorScheme, and theme-color meta", () => {
    createMockMatchMedia(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, "system");
    new Function(THEME_INIT_SCRIPT)();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(
      document
        .querySelector('meta[name="theme-color"]')
        ?.getAttribute("content")
    ).toBe(THEME_COLOR_DARK);
  });
});

// ---------------------------------------------------------------------------
// Automated WCAG AA Contrast Audit against app/globals.css CSS Custom Props
// ---------------------------------------------------------------------------

type Rgb = [number, number, number];

function parseCssBlockVars(css: string, selectorRegex: RegExp): Record<string, Rgb> {
  const match = css.match(selectorRegex);
  const block = match?.[1];
  if (!block) {
    throw new Error(`Could not find CSS block matching ${selectorRegex}`);
  }
  const vars: Record<string, Rgb> = {};
  const varRegex = /--color-([a-z0-9-]+)\s*:\s*(\d+)\s+(\d+)\s+(\d+)\s*;/g;
  let m: RegExpExecArray | null;
  while ((m = varRegex.exec(block)) !== null) {
    const key = m[1];
    if (key) {
      vars[key] = [Number(m[2]), Number(m[3]), Number(m[4])];
    }
  }
  return vars;
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance([r, g, b]: Rgb): number {
  return (
    0.2126 * channelToLinear(r) +
    0.7152 * channelToLinear(g) +
    0.0722 * channelToLinear(b)
  );
}

function contrastRatio(fg: Rgb, bg: Rgb): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("WCAG AA contrast invariants for light & dark CSS tokens", () => {
  const globalsPath = path.resolve(process.cwd(), "app/globals.css");
  const css = fs.readFileSync(globalsPath, "utf8");
  const lightVars = parseCssBlockVars(css, /:root\s*\{([\s\S]*?)\}/);
  const darkVars = parseCssBlockVars(
    css,
    /\[data-theme="dark"\]\s*\{([\s\S]*?)\}/
  );

  const WHITE: Rgb = [255, 255, 255];

  for (const [modeName, tokens] of [
    ["light", lightVars],
    ["dark", darkVars],
  ] as const) {
    it(`${modeName} theme meets >= 4.5:1 WCAG AA contrast for all semantic pairs`, () => {
      const pairs: Array<[string, Rgb | undefined, Rgb | undefined]> = [
        ["brand-ink on brand-cream", tokens["brand-ink"], tokens["brand-cream"]],
        ["brand-ink on brand-surface", tokens["brand-ink"], tokens["brand-surface"]],
        ["brand-ink on brand-muted", tokens["brand-ink"], tokens["brand-muted"]],
        ["brand-ink-muted on brand-surface", tokens["brand-ink-muted"], tokens["brand-surface"]],
        ["brand-ink-muted on brand-cream", tokens["brand-ink-muted"], tokens["brand-cream"]],
        ["brand-heading on brand-surface", tokens["brand-heading"], tokens["brand-surface"]],
        ["brand-heading on brand-cream", tokens["brand-heading"], tokens["brand-cream"]],
        ["white on brand-blue", WHITE, tokens["brand-blue"]],
        ["brand-blue-dark on brand-saffron", tokens["brand-blue-dark"], tokens["brand-saffron"]],
        ["status-success on status-success-bg", tokens["status-success"], tokens["status-success-bg"]],
        ["status-success on brand-surface", tokens["status-success"], tokens["brand-surface"]],
        ["status-danger on status-danger-bg", tokens["status-danger"], tokens["status-danger-bg"]],
        ["status-danger on brand-surface", tokens["status-danger"], tokens["brand-surface"]],
        ["status-warning on status-warning-bg", tokens["status-warning"], tokens["status-warning-bg"]],
        ["status-warning on brand-surface", tokens["status-warning"], tokens["brand-surface"]],
        ["status-info on status-info-bg", tokens["status-info"], tokens["status-info-bg"]],
        ["status-info on brand-surface", tokens["status-info"], tokens["brand-surface"]],
      ];

      for (const [label, fg, bg] of pairs) {
        expect(fg, `Missing fg token for ${label}`).toBeDefined();
        expect(bg, `Missing bg token for ${label}`).toBeDefined();
        const ratio = contrastRatio(fg!, bg!);
        expect(
          ratio,
          `${modeName} ${label} contrast ${ratio.toFixed(2)}:1 < 4.5:1`
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
