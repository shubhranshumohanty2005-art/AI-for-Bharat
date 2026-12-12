import { expect, test, type Locator, type Page } from "@playwright/test";
import { TEST_FIXTURE_PASSWORD, TEST_OFFICER_EMAIL } from "../fixtures/emulator-seed";

/**
 * Invisible-text regression suite for three elements:
 *  1. "Sign Out & Switch to Admin" — data-testid="sign-out-admin-btn"
 *  2. "Open Full Queue" — data-testid="open-full-queue-btn"
 *  3. "Illustrative Readiness (Not CIBIL)" badge — data-testid="illustrative-badge"
 *     (rendered by components/marketing/LandingPage.tsx previewLabel pill;
 *      AuthShell on /register + /login contains no such badge — verified in diagnosis)
 *
 * Chromium's autofill agent injects `caret-color: transparent` onto inputs
 * before hydration in CI, producing a benign hydration console error that
 * originates outside the app. Only that specific message is filtered; every
 * other console/page error fails the suite.
 */

const AFTER_DIR = "perf-results/text-fix-after";
const VIEWPORTS = [
  { width: 320, height: 812, label: "320" },
  { width: 375, height: 812, label: "375" },
  { width: 1280, height: 800, label: "1280" },
];
const LANGS = ["en", "hi", "or"] as const;

function attachConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && !/caret-color/.test(msg.text())) {
      errors.push(`${msg.location().url}: ${msg.text()}`);
    }
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

async function setTheme(page: Page, theme: "light" | "dark"): Promise<void> {
  await page.evaluate((t) => {
    try { window.localStorage.setItem("creditsetu_theme_pref_v1", t); } catch {}
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t;
  }, theme);
}

async function setLang(page: Page, lang: string): Promise<void> {
  await page.evaluate((l) => {
    try { window.localStorage.setItem("creditsetu_lang_pref_v2", l); } catch {}
    document.documentElement.lang = l;
  }, lang);
}

async function loginOfficer(page: Page): Promise<void> {
  await page.goto("/officer/login");
  await page.locator("#officer-email").fill(TEST_OFFICER_EMAIL);
  await page.locator("#officer-password").fill(TEST_FIXTURE_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/(officer|dashboard)/, { timeout: 20000 });
}

type Rgb = [number, number, number];

async function computedColors(el: Locator): Promise<{ color: Rgb; bg: Rgb; iconColor: Rgb | null }> {
  return el.evaluate((node) => {
    const parse = (s: string): [number, number, number] => {
      const m = s.match(/[\d.]+/g) ?? ["0", "0", "0"];
      return [Number(m[0]), Number(m[1]), Number(m[2])];
    };
    const cs = window.getComputedStyle(node);
    const icon = node.querySelector("svg");
    const iconColor = icon ? parse(window.getComputedStyle(icon).color) : null;
    return { color: parse(cs.color), bg: parse(cs.backgroundColor), iconColor };
  });
}

function luminance([r, g, b]: Rgb): number {
  const ch = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function contrast(fg: Rgb, bg: Rgb): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function badgeEffectiveContrast(el: Locator): Promise<{ text: number; icon: number }> {
  return el.evaluate((node) => {
    const parse = (s: string): [number, number, number] => {
      const m = s.match(/[\d.]+/g) ?? ["0", "0", "0"];
      return [Number(m[0]), Number(m[1]), Number(m[2])];
    };
    const lum = ([r, g, b]: [number, number, number]) => {
      const ch = (c: number) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
    };
    const ratio = (fg: [number, number, number], bg: [number, number, number]) => {
      const l1 = lum(fg);
      const l2 = lum(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const cs = window.getComputedStyle(node);
    const textColor = parse(cs.color);
    const icon = node.querySelector("svg");
    const iconColor = icon ? parse(window.getComputedStyle(icon).color) : textColor;

    // Find gradient ancestor behind the pill (white/15 pill composited over it)
    let bgStops: Array<[number, number, number]> = [];
    let cursor: HTMLElement | null = node as HTMLElement;
    while (cursor && bgStops.length === 0) {
      const img = window.getComputedStyle(cursor).backgroundImage;
      if (img && img.includes("linear-gradient")) {
        const stops = [...img.matchAll(/rgba?\(([^)]+)\)/g)].map((m) => parse(m[1] ?? ""));
        if (stops.length > 0) bgStops = stops;
      }
      cursor = cursor.parentElement;
    }
    if (bgStops.length === 0) bgStops = [[0, 0, 0]];

    // Composite the pill's own translucent background over each gradient stop
    const pillBg = cs.backgroundColor.match(/[\d.]+/g) ?? ["0", "0", "0", "0"];
    const alpha = Number(pillBg[3] ?? "0");
    const pillRgb: [number, number, number] = [Number(pillBg[0]), Number(pillBg[1]), Number(pillBg[2])];
    const composited = bgStops.map(
      (stop) =>
        stop.map((c, idx) => Math.round(alpha * pillRgb[idx]! + (1 - alpha) * c)) as [
          number,
          number,
          number,
        ]
    );
    const textMin = Math.min(...composited.map((bg) => ratio(textColor, bg)));
    const iconMin = Math.min(...composited.map((bg) => ratio(iconColor, bg)));
    return { text: textMin, icon: iconMin };
  });
}

async function assertStateContrast(el: Locator, label: string, opts?: { badge?: boolean }) {
  const box = await el.boundingBox();
  expect(box, `${label} bounding box`).not.toBeNull();
  expect(box!.width, `${label} width non-empty`).toBeGreaterThan(0);
  expect(box!.height, `${label} height non-empty`).toBeGreaterThan(0);

  if (opts?.badge) {
    const { text, icon } = await badgeEffectiveContrast(el);
    expect(text, `${label} badge text contrast ${text.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    expect(icon, `${label} badge icon contrast ${icon.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
  } else {
    const { color, bg, iconColor } = await computedColors(el);
    expect(contrast(color, bg), `${label} contrast ${contrast(color, bg).toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    if (iconColor) {
      expect(contrast(iconColor, bg), `${label} icon contrast`).toBeGreaterThanOrEqual(4.5);
      // icon uses currentColor: icon color equals element text color
      expect(iconColor).toEqual(color);
    }
  }
  return box!;
}

async function assertButtonStates(
  page: Page,
  el: Locator,
  name: string,
  opts?: { activeScreenshotPath?: string }
) {
  const boxes: Array<{ width: number; height: number }> = [];

  // default
  let box = await assertStateContrast(el, `${name} default`);
  boxes.push(box);

  // hover
  await el.hover();
  await page.waitForTimeout(300);
  box = await assertStateContrast(el, `${name} hover`);
  boxes.push(box);

  // focus-visible via keyboard tab hunt
  await page.keyboard.press("Escape").catch(() => {});
  let focused = false;
  for (let i = 0; i < 40 && !focused; i++) {
    await page.keyboard.press("Tab");
    focused = await el.evaluate((n) => document.activeElement === n);
  }
  expect(focused, `${name} focusable via keyboard`).toBe(true);
  await page.waitForTimeout(200);
  box = await assertStateContrast(el, `${name} focus`);
  boxes.push(box);

  // active (mouse down on element center). Screenshot while pressed, then
  // release the mouse OUTSIDE the element so no click navigation/sign-out fires.
  const b = await el.boundingBox();
  expect(b).not.toBeNull();
  await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  box = await assertStateContrast(el, `${name} active`);
  boxes.push(box);
  if (opts?.activeScreenshotPath) {
    await el.screenshot({ path: opts.activeScreenshotPath });
  }
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await page.waitForTimeout(200);

  // no layout shift between states
  for (const other of boxes) {
    expect(Math.abs(other.width - boxes[0]!.width), `${name} width shift`).toBeLessThanOrEqual(1.5);
    expect(Math.abs(other.height - boxes[0]!.height), `${name} height shift`).toBeLessThanOrEqual(1.5);
  }
}

test.describe("Invisible text fixes", () => {
  test("Illustrative Readiness badge readable light/dark, en/hi/or, 320/375/1280", async ({ page }) => {
    test.setTimeout(240000);
    const errors = attachConsoleErrors(page);
    const fs = require("fs");
    fs.mkdirSync(AFTER_DIR, { recursive: true });

    const badge = page.locator('[data-testid="illustrative-badge"]');

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const lang of LANGS) {
        for (const theme of ["light", "dark"] as const) {
          await page.goto("/", { waitUntil: "domcontentloaded" });
          await setLang(page, lang);
          await setTheme(page, theme);
          await page.reload({ waitUntil: "domcontentloaded" });
          await setLang(page, lang);
          await setTheme(page, theme);

          await expect(badge).toBeVisible({ timeout: 15000 });
          // hi/or bundles load lazily; wait for translated text
          const expected =
            lang === "en"
              ? /Illustrative Readiness \(Not CIBIL\)/
              : lang === "hi"
                ? /सांकेतिक तैयारी \(CIBIL नहीं\)/
                : /ସୂଚନାମୂଳକ ପ୍ରସ୍ତୁତି \(CIBIL ନୁହେଁ\)/;
          await expect(badge, `${lang} badge text`).toContainText(expected, { timeout: 10000 });

          await badge.scrollIntoViewIfNeeded().catch(() => {});
          await page.waitForTimeout(250);
          await assertStateContrast(badge, `badge ${vp.label} ${lang} ${theme}`, { badge: true });

          // no clipping/overflow of the pill itself
          const scroll = await page.evaluate(() => ({
            sw: document.documentElement.scrollWidth,
            cw: document.documentElement.clientWidth,
          }));
          expect(scroll.sw, `badge ${vp.label} horizontal scroll`).toBeLessThanOrEqual(scroll.cw + 1);

          if (vp.label === "375" || vp.label === "1280") {
            await badge.screenshot({ path: `${AFTER_DIR}/after-badge-landing-${vp.label}-${theme}-${lang}.png` });
          }
        }
      }
    }
    expect(errors, `console errors:\n${errors.join("\n")}`).toEqual([]);
  });

  test("Open Full Queue readable in all states, light/dark, 320/375/1280, no layout shift", async ({ page }) => {
    test.setTimeout(240000);
    const errors = attachConsoleErrors(page);
    const fs = require("fs");
    fs.mkdirSync(AFTER_DIR, { recursive: true });
    await loginOfficer(page);

    const btn = page.locator('[data-testid="open-full-queue-btn"]');

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const theme of ["light", "dark"] as const) {
        await page.goto("/officer/dashboard", { waitUntil: "domcontentloaded" });
        await setTheme(page, theme);
        await page.reload({ waitUntil: "domcontentloaded" });
        await setTheme(page, theme);
        await expect(btn, `queue btn ${vp.label} ${theme}`).toBeVisible({ timeout: 20000 });
        await btn.scrollIntoViewIfNeeded().catch(() => {});

        if (vp.label === "375") {
          await btn.hover();
          await page.waitForTimeout(300);
          await btn.screenshot({ path: `${AFTER_DIR}/after-queue-btn-375-${theme}-hover.png` });
          await assertButtonStates(page, btn, `queue 375 ${theme}`);
        } else {
          await assertStateContrast(btn, `queue ${vp.label} ${theme} default`);
          await btn.hover();
          await page.waitForTimeout(250);
          await assertStateContrast(btn, `queue ${vp.label} ${theme} hover`);
          boxReset(btn);
        }
      }
    }
    expect(errors, `console errors:\n${errors.join("\n")}`).toEqual([]);
  });

  test("Sign Out & Switch to Admin readable in all states, light/dark, 320/375/1280, no layout shift", async ({ page }) => {
    test.setTimeout(240000);
    const errors = attachConsoleErrors(page);
    const fs = require("fs");
    fs.mkdirSync(AFTER_DIR, { recursive: true });
    await loginOfficer(page);

    const btn = page.locator('[data-testid="sign-out-admin-btn"]');

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const theme of ["light", "dark"] as const) {
        await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
        await setTheme(page, theme);
        await page.reload({ waitUntil: "domcontentloaded" });
        await setTheme(page, theme);
        await expect(btn, `admin btn ${vp.label} ${theme}`).toBeVisible({ timeout: 20000 });
        await btn.scrollIntoViewIfNeeded().catch(() => {});

        if (vp.label === "375") {
          await btn.hover();
          await page.waitForTimeout(300);
          await btn.screenshot({ path: `${AFTER_DIR}/after-admin-btn-375-${theme}-hover.png` });
          await assertButtonStates(page, btn, `admin 375 ${theme}`);
        } else {
          await assertStateContrast(btn, `admin ${vp.label} ${theme} default`);
          await btn.hover();
          await page.waitForTimeout(250);
          await assertStateContrast(btn, `admin ${vp.label} ${theme} hover`);
          boxReset(btn);
        }
      }
    }
    expect(errors, `console errors:\n${errors.join("\n")}`).toEqual([]);
  });
});

// no-op helper kept for readability of state loops (mouse reset)
function boxReset(_el: Locator): void {
  void _el;
}
