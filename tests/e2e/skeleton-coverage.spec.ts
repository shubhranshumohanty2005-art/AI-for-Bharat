import { expect, test, type Page } from "@playwright/test";

const SCREENSHOT_DIR = "perf-results/skeleton-shots";

function ensureScreenshotDir(): void {
  const fs = require("fs");
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
}

function getSkeletonSelector(routePath: string): string {
  // Different routes have different skeleton components based on their class
  const skeletons: Record<string, string> = {
    "/": "skeleton-block",
    "/login": "skeleton-form",
    "/register": "skeleton-form",
    "/officer/login": "skeleton-form",
    "/dashboard": "skeleton-grid",
    "/officer/dashboard": "skeleton-grid",
    "/admin/dashboard": "skeleton-grid",
  };
  return skeletons[routePath] || "skeleton-block";
}

test.describe("Skeleton Loading - Basic Visibility", () => {
  const routes = [
    { path: "/", slug: "landing" },
    { path: "/login", slug: "login" },
    { path: "/register", slug: "register" },
    { path: "/officer/login", slug: "officer-login" },
    { path: "/dashboard", slug: "dashboard" },
    { path: "/officer/dashboard", slug: "officer-dashboard" },
    { path: "/admin/dashboard", slug: "admin-dashboard" },
  ];

  routes.forEach(({ path, slug }) => {
    test(`skeleton visible on ${path}`, async ({ page }) => {
      test.setTimeout(30000);

      await page.goto(path, { waitUntil: "domcontentloaded" });

      // Skeleton should be visible on first load
      const skeletonSelector = getSkeletonSelector(path);
      await expect(page.locator(skeletonSelector)).toBeVisible({
        timeout: 5000,
      });

      // Real content should eventually appear (skeleton should disappear)
      await expect(page.locator(skeletonSelector)).toBeHidden({
        timeout: 15000,
      });
    });
  });
});

test.describe("Skeleton Animation Rules", () => {
  test("skeleton uses only transform/opacity animation", async ({ page }) => {
    test.setTimeout(30000);

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Check that skeleton shimmer elements exist
    const hasSkeleton = await page.locator(".skeleton-block").first().isVisible();
    expect(hasSkeleton).toBe(true);

    // Verify no backdrop-filter or heavy blur is used in computed style
    const computedStyle = await page.evaluate(() => {
      const el = document.querySelector(".skeleton-block") || document.body;
      const style = window.getComputedStyle(el);
      return {
        backdropFilter: style.backdropFilter,
        filter: style.filter,
      };
    });

    expect(computedStyle.backdropFilter).toBe("none");
    expect(computedStyle.filter).toBe("none");
  });

  test("skeleton respects prefers-reduced-motion", async ({ page }) => {
    test.setTimeout(30000);

    // Enable prefers-reduced-motion via page evaluation
    await page.addInitScript(() => {
      window.matchMedia = (query: string): MediaQueryList => {
        const matches = query.includes("prefers-reduced-motion: reduce");
        return {
          matches,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        } as MediaQueryList;
      };
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Check that reduced-motion class is applied
    const reducedMotionClass = await page.evaluate(() => {
      return document.documentElement.classList.contains("reduced-motion");
    });
    expect(reducedMotionClass).toBe(true);
  });
});

test.describe("Skeleton Coverage Routes", () => {
  test("all data views have skeleton loading", async ({ page }) => {
    test.setTimeout(30000);

    // Test key routes render with skeleton on first load
    const keyRoutes = ["/", "/login", "/dashboard", "/officer/login"];

    for (const route of keyRoutes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });

      // Each route should show skeleton on initial load
      const hasSkeleton = await page.locator(".skeleton-block").first().isVisible();
      expect(hasSkeleton, `${route} should show skeleton on first load`).toBe(true);

      // Content should eventually load
      await expect(page.locator(".skeleton-block")).toBeHidden({
        timeout: 10000,
      });
    }
  });

  test("screenshots in light & dark at 375px and 1280px", async ({ page }) => {
    test.setTimeout(60000);

    const viewports = [
      { width: 375, height: 812, label: "mobile-375" },
      { width: 1280, height: 800, label: "desktop-1280" },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/", { waitUntil: "domcontentloaded" });

      // Capture light mode screenshot
      await page.evaluate(() => {
        ; (window as any).localStorage.setItem(
          "creditsetu_theme_pref_v1",
          "light"
        );
        ; (window as any).document.documentElement.dataset.theme = "light";
        ; (window as any).document.documentElement.style.colorScheme = "light";
      });

      await page.waitForTimeout(300);
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/skeleton-${vp.label}-light.png`,
        fullPage: false,
      });

      // Capture dark mode screenshot
      await page.evaluate(() => {
        ; (window as any).localStorage.setItem(
          "creditsetu_theme_pref_v1",
          "dark"
        );
        ; (window as any).document.documentElement.dataset.theme = "dark";
        ; (window as any).document.documentElement.style.colorScheme = "dark";
      });

      await page.waitForTimeout(300);
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/skeleton-${vp.label}-dark.png`,
        fullPage: false,
      });
    }
  });
});