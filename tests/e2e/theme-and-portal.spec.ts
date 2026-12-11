import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  TEST_ADMIN_EMAIL,
  TEST_FIXTURE_PASSWORD,
  TEST_OFFICER_EMAIL,
  TEST_USER_EMAIL,
} from "../fixtures/emulator-seed";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "test-results/screenshots");

function ensureScreenshotDir(): void {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function setThemeViaStorage(
  page: Page,
  theme: "light" | "dark"
): Promise<void> {
  await page.evaluate((nextTheme) => {
    window.localStorage.setItem("creditsetu_theme_pref_v1", nextTheme);
    document.cookie = `creditsetu_theme=${nextTheme}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
  }, theme);
}

async function assertVisualIntegrity(
  page: Page,
  expectedTheme: "light" | "dark",
  label: string
): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-theme", expectedTheme);

  const metrics = await page.evaluate(() => {
    const html = document.documentElement;
    const bodyStyle = window.getComputedStyle(document.body);
    const heading = document.querySelector("h1, h2");
    const headingStyle = heading ? window.getComputedStyle(heading) : null;
    const headingRect = heading ? heading.getBoundingClientRect() : null;
    return {
      scrollWidth: html.scrollWidth,
      innerWidth: window.innerWidth,
      bodyBg: bodyStyle.backgroundColor,
      bodyColor: bodyStyle.color,
      headingText: heading?.textContent?.trim() ?? "",
      headingColor: headingStyle?.color ?? "",
      headingWidth: headingRect?.width ?? 0,
      headingHeight: headingRect?.height ?? 0,
    };
  });

  expect(
    metrics.scrollWidth,
    `${label} horizontal overflow (${metrics.scrollWidth} > ${metrics.innerWidth})`
  ).toBeLessThanOrEqual(metrics.innerWidth + 2);
  expect(metrics.bodyColor).not.toBe(metrics.bodyBg);
  if (metrics.headingText) {
    expect(metrics.headingWidth).toBeGreaterThan(0);
    expect(metrics.headingHeight).toBeGreaterThan(0);
    expect(metrics.headingColor).not.toBe(metrics.bodyBg);
  }
}

async function captureThemeScreenshots(
  page: Page,
  routePath: string,
  slug: string,
  consoleErrors: string[]
): Promise<void> {
  ensureScreenshotDir();
  for (const theme of ["light", "dark"] as const) {
    for (const vp of [
      { name: "mobile-375", width: 375, height: 812 },
      { name: "desktop-1280", width: 1280, height: 800 },
    ] as const) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(routePath, { waitUntil: "domcontentloaded" });
      await setThemeViaStorage(page, theme);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(350);
      await assertVisualIntegrity(page, theme, `${slug}-${theme}-${vp.name}`);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${slug}-${theme}-${vp.name}.png`),
        fullPage: false,
      });
    }
  }
  expect(consoleErrors).toEqual([]);
}

test.describe("Dark Mode, Portal Entry Points & Auth Redirects", () => {
  test("signed-out landing page shows 3 sign-in entry points, zero /dashboard links, trilingual support, and theme toggle persistence", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    // Zero direct /dashboard links while signed out
    await expect(page.locator('a[href="/dashboard"]')).toHaveCount(0);

    // 3 portal entry points exist
    await expect(page.locator('a[href="/login"]').first()).toBeVisible();
    await expect(page.locator('a[href="/register"]').first()).toBeVisible();
    await expect(page.locator('a[href="/officer/login"]').first()).toBeVisible();
    await expect(
      page.locator('a[href="/officer/login?role=admin"]').first()
    ).toBeVisible();

    // Switch languages on landing page
    await page.getByRole("button", { name: "हिंदी" }).first().click();
    await expect(page.getByText(/अधिकारी पोर्टल/).first()).toBeVisible();
    await page.getByRole("button", { name: "ଓଡ଼ିଆ" }).first().click();
    await expect(page.getByText(/ଅଧିକାରୀ ପୋର୍ଟାଲ୍/).first()).toBeVisible();
    await page.getByRole("button", { name: "English" }).first().click();

    // ThemeToggle persists dark mode across reload
    const toggle = page.getByTestId("theme-toggle").first();
    await toggle.click(); // light -> dark (or system -> light -> dark)
    const current = await page.locator("html").getAttribute("data-theme");
    if (current !== "dark") {
      await toggle.click();
    }
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    expect(consoleErrors).toEqual([]);
  });

  test("direct visits to protected dashboards while signed out redirect with next param", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/, {
      timeout: 15_000,
    });

    await page.goto("/officer/dashboard");
    await expect(page).toHaveURL(
      /\/officer\/login\?next=(?:%2F|\/)officer(?:%2F|\/)dashboard/,
      { timeout: 15_000 }
    );

    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(
      /\/officer\/login\?role=admin&next=(?:%2F|\/)admin(?:%2F|\/)dashboard/,
      { timeout: 15_000 }
    );
  });

  test("screenshots in light & dark at 375px & 1280px for public pages and authenticated dashboards + role-aware landing CTAs", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    // Public pages
    await captureThemeScreenshots(page, "/", "landing", consoleErrors);
    await captureThemeScreenshots(page, "/login", "login", consoleErrors);
    await captureThemeScreenshots(page, "/register", "register", consoleErrors);
    await captureThemeScreenshots(
      page,
      "/officer/login",
      "officer-login",
      consoleErrors
    );

    // Borrower login -> landing role-aware CTA -> /dashboard screenshots
    await page.goto("/login");
    await page.locator("#login-email").fill(TEST_USER_EMAIL);
    await page.locator("#login-password").fill(TEST_FIXTURE_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /Go to my dashboard/i }).first()
    ).toBeVisible({ timeout: 10_000 });
    await captureThemeScreenshots(page, "/dashboard", "dashboard", consoleErrors);

    // Sign out borrower via landing button
    await page.goto("/");
    await page.getByRole("button", { name: /Sign out/i }).first().click();
    await expect(page.locator('a[href="/login"]').first()).toBeVisible({
      timeout: 10_000,
    });

    // Officer login -> landing role-aware CTA -> /officer/dashboard screenshots
    await page.goto("/officer/login");
    await page.locator("#officer-email").fill(TEST_OFFICER_EMAIL);
    await page.locator("#officer-password").fill(TEST_FIXTURE_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/officer\/dashboard/, { timeout: 15_000 });

    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /Officer dashboard/i }).first()
    ).toBeVisible({ timeout: 10_000 });
    await captureThemeScreenshots(
      page,
      "/officer/dashboard",
      "officer-dashboard",
      consoleErrors
    );

    // Sign out officer
    await page.goto("/");
    await page.getByRole("button", { name: /Sign out/i }).first().click();
    await expect(page.locator('a[href="/officer/login"]').first()).toBeVisible({
      timeout: 10_000,
    });

    // Admin login via ?role=admin -> landing role-aware CTA -> /admin/dashboard screenshots
    await page.goto("/officer/login?role=admin");
    await expect(page.getByText(/Admin Portal/i).first()).toBeVisible();
    await page.locator("#officer-email").fill(TEST_ADMIN_EMAIL);
    await page.locator("#officer-password").fill(TEST_FIXTURE_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 15_000 });

    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /Admin dashboard/i }).first()
    ).toBeVisible({ timeout: 10_000 });
    await captureThemeScreenshots(
      page,
      "/admin/dashboard",
      "admin-dashboard",
      consoleErrors
    );
  });
});
