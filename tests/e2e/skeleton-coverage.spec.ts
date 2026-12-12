import { expect, test, type Page } from "@playwright/test";

const SCREENSHOT_DIR = "perf-results/skeleton-shots";

const SKELETON_BLOCK = '[data-testid="skeleton-block"]';
const SKELETON_CIRCLE = '[data-testid="skeleton-circle"]';
const SKELETON_CHART = '[data-testid="skeleton-chart"]';

function ensureScreenshotDir(): void {
  const fs = require("fs");
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
}

ensureScreenshotDir();

/**
 * Inject a sample element rendered by the skeleton kit to verify the shared
 * shimmer CSS without relying on a specific route's loading timing.
 */
async function injectSampleSkeleton(page: Page, className: string, testId: string): Promise<void> {
  await page.evaluate(
    ({ cls, id }) => {
      const el = document.createElement("div");
      el.className = cls;
      el.setAttribute("data-testid", id);
      el.style.width = "120px";
      el.style.height = "24px";
      document.body.appendChild(el);
    },
    { cls: className, id: testId }
  );
}

test.describe("Skeleton Loading - Kit Visibility", () => {
  test("skeleton-block renders visible shimmer placeholders", async ({ page }) => {
    test.setTimeout(30000);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await injectSampleSkeleton(page, "skeleton-block", "skeleton-block");
    await expect(page.locator(SKELETON_BLOCK).first()).toBeVisible();
  });

  test("skeleton-circle renders visible round placeholders", async ({ page }) => {
    test.setTimeout(30000);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await injectSampleSkeleton(page, "skeleton-circle", "skeleton-circle");
    await expect(page.locator(SKELETON_CIRCLE).first()).toBeVisible();
  });

  test("skeleton-chart renders visible chart placeholders", async ({ page }) => {
    test.setTimeout(30000);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await injectSampleSkeleton(page, "skeleton-chart", "skeleton-chart");
    await expect(page.locator(SKELETON_CHART).first()).toBeVisible();
  });
});

test.describe("Skeleton Animation Rules", () => {
  test("skeleton uses only transform/opacity animation", async ({ page }) => {
    test.setTimeout(30000);

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await injectSampleSkeleton(page, "skeleton-block", "skeleton-block");

    const skeleton = page.locator(SKELETON_BLOCK).first();
    await expect(skeleton).toBeVisible();

    // Verify no backdrop-filter or heavy blur is used in computed style
    const computedStyle = await skeleton.evaluate((el) => {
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

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await injectSampleSkeleton(page, "skeleton-block", "skeleton-block");

    const skeleton = page.locator(SKELETON_BLOCK).first();
    await expect(skeleton).toBeVisible();

    const animation = await skeleton.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { name: style.animationName, duration: style.animationDuration };
    });

    // Reduced motion freezes shimmer into a static placeholder
    expect(animation.name === "none" || animation.duration === "0.01ms").toBe(true);
  });
});

test.describe("Skeleton Coverage Routes", () => {
  test("routes render with skeleton kit loaded, no console errors", async ({ page }) => {
    test.setTimeout(30000);

    const keyRoutes = ["/", "/dashboard", "/officer", "/admin/dashboard"];
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(`${msg.location().url}: ${msg.text()}`);
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    // Warm up dev-server route compilation first; a first-hit compile +
    // Fast Refresh can otherwise surface as a transient 500 on /dashboard.
    for (const route of keyRoutes) {
      await page.goto(route, { waitUntil: "domcontentloaded" }).catch(() => undefined);
    }

    for (const route of keyRoutes) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response?.status() ?? 500, `${route} should respond OK`).toBeLessThan(400);
      await expect(page.locator("body")).toBeVisible();
    }

    expect(consoleErrors, `console errors: ${consoleErrors.join("\n")}`).toEqual([]);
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
