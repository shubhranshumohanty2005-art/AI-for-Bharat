import { describe, expect, it } from "vitest";

/**
 * WCAG contrast helper + token-pair assertions for the three fixed elements:
 *  1. "Sign Out & Switch to Admin" (admin/dashboard)
 *  2. "Open Full Queue" (officer/dashboard)
 *  3. "Illustrative Readiness (Not CIBIL)" badge (LandingPage previewLabel pill)
 *
 * Token values mirror app/globals.css (:root light / [data-theme="dark"]).
 * Badge backgrounds are the rendered pill sample points measured by
 * Playwright diagnosis (white/15 composite over the hero gradient).
 */

type Rgb = readonly [number, number, number];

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
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const BRAND_BLUE_LIGHT: Rgb = [11, 42, 91]; // rgb(var(--color-brand-blue)) light
const BRAND_BLUE_DARK: Rgb = [7, 29, 64]; // --color-brand-blue-dark (both themes)
const BRAND_SAFFRON: Rgb = [245, 158, 11]; // --color-brand-saffron (both themes)
const BRAND_SAFFRON_DARK: Rgb = [217, 119, 6]; // --color-brand-saffron-dark (both themes)
const NAVY_TEXT_DARK: Rgb = [7, 29, 64]; // dark:text-brand-blue-dark
const CREAM: Rgb = [254, 243, 199]; // .preview-label-pill color (both themes)
const AMBER_300: Rgb = [252, 211, 77]; // .preview-label-shield color
const OLD_BADGE_DARK_TEXT: Rgb = [66, 43, 12]; // old dark-mode --color-brand-saffron-light

// Pill backgrounds are the pill's bg-black/25 composited over the hero
// gradient stops (worst-case lightest/darkest per theme, computed from the
// token stops in globals.css). Pre-fix rendered samples with bg-white/15
// measured 1.14–1.99:1 for the old dark token (see diagnosis notes).
const PILL_POINTS = {
  light: { lightest: [16, 48, 100] as Rgb, darkest: [5, 22, 48] as Rgb },
  dark: { lightest: [28, 74, 176] as Rgb, darkest: [5, 22, 48] as Rgb },
} as const;

describe("contrast helper sanity", () => {
  it("identical colors give 1.0 (the original dark-hover bug)", () => {
    expect(contrast(NAVY_TEXT_DARK, BRAND_BLUE_DARK)).toBeCloseTo(1, 5);
  });

  it("old badge dark token fails against every sampled pill point", () => {
    for (const theme of ["light", "dark"] as const) {
      for (const point of Object.values(PILL_POINTS[theme])) {
        expect(contrast(OLD_BADGE_DARK_TEXT, point)).toBeLessThan(4.5);
      }
    }
  });
});

describe("staff buttons (Sign Out & Switch to Admin / Open Full Queue)", () => {
  const cases: Array<{ name: string; fg: Rgb; bg: Rgb }> = [
    { name: "light default white on brand-blue", fg: WHITE, bg: BRAND_BLUE_LIGHT },
    { name: "light hover/focus/active white on brand-blue-dark", fg: WHITE, bg: BRAND_BLUE_DARK },
    { name: "dark default navy on amber", fg: NAVY_TEXT_DARK, bg: BRAND_SAFFRON },
    {
      name: "dark hover/focus/active navy on amber-dark (dark:hover fix)",
      fg: NAVY_TEXT_DARK,
      bg: BRAND_SAFFRON_DARK,
    },
  ];

  it.each(cases)(">= 4.5:1 — $name", ({ fg, bg }) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("Illustrative Readiness badge", () => {
  it.each(["light", "dark"] as const)(
    "%s theme: cream text >= 4.5:1 at lightest and darkest sampled pill points",
    (theme) => {
      for (const point of Object.values(PILL_POINTS[theme])) {
        expect(contrast(CREAM, point)).toBeGreaterThanOrEqual(4.5);
      }
    }
  );

  it.each(["light", "dark"] as const)(
    "%s theme: amber-300 shield >= 4.5:1 at lightest and darkest sampled pill points",
    (theme) => {
      for (const point of Object.values(PILL_POINTS[theme])) {
        expect(contrast(AMBER_300, point)).toBeGreaterThanOrEqual(4.5);
      }
    }
  );
});
