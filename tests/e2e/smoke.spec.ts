import { expect, test } from "@playwright/test";
import {
  TEST_ADMIN_EMAIL,
  TEST_FIXTURE_PASSWORD,
  TEST_OFFICER_EMAIL,
  TEST_USER_EMAIL,
} from "../fixtures/emulator-seed";

test.describe("CreditSetu Lite Firebase Auth & Firestore E2E Smoke Suite", () => {
  test("borrower signs in via Firebase Auth /login, grants consent, runs assessment & AI explainer, and withdraws consent", async ({
    page,
  }) => {
    test.setTimeout(90_000);

    // 1. Landing page renders synthetic disclaimer and links to /login
    await page.goto("/");
    await expect(page.getByText(/SYNTHETIC DATA/i).first()).toBeVisible();

    // 2. Borrower Firebase Auth login via /login (no demo controls present)
    await page.goto("/login");
    await expect(page.getByRole("button", { name: /Demo User|Quick Demo/i })).toHaveCount(0);
    await page.locator("#login-email").fill(TEST_USER_EMAIL);
    await page.locator("#login-password").fill(TEST_FIXTURE_PASSWORD);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    // 3. Grant granular consent in Consent Center
    await page.goto("/dashboard/consent");
    await page
      .getByRole("button", { name: /Give Consent|Update Consent|Agree/i })
      .click();
    await expect(page.getByText(/ACTIVE · ID:/i).first()).toBeVisible({ timeout: 15_000 });

    // 4. Build Cash-Flow Readiness Assessment
    await page.goto("/dashboard/assessment");
    await page
      .getByRole("button", {
        name: /Generate Illustrative Assessment|Recompute with Active Consent|Run Assessment|Build|Re-run/i,
      })
      .click();
    await expect(
      page.getByRole("button", { name: /Recompute with Active Consent/i })
    ).toBeVisible({
      timeout: 25_000,
    });

    // 5. Ask AI Explainer
    await page.goto("/dashboard/ai-explainer");
    await page
      .getByPlaceholder(/Type your credit question|Ask|question|loan/i)
      .fill("Why was my loan delayed?");
    await page
      .getByRole("button", { name: /Ask AI Explainer|Ask|Send/i })
      .click();
    await expect(page.getByText(/Why was my loan delayed\?/i)).toBeVisible({
      timeout: 20_000,
    });

    // 6. Withdraw Consent mid-journey and verify confirmation
    await page.goto("/dashboard/consent");
    await page.getByRole("button", { name: /Withdraw Consent/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Yes, withdraw|Confirm/i })
      .click();
    await expect(page.getByText(/WITHDRAWN/i).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("offline-then-online referral sync simulation after Firebase Auth login", async ({
    page,
  }) => {
    test.setTimeout(90_000);

    await page.goto("/login");
    await page.locator("#login-email").fill(TEST_USER_EMAIL);
    await page.locator("#login-password").fill(TEST_FIXTURE_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    await page.goto("/dashboard/consent");
    await page
      .getByRole("button", { name: /Give Consent|Update Consent|Agree/i })
      .click();
    await expect(page.getByText(/ACTIVE · ID:/i).first()).toBeVisible({ timeout: 15_000 });

    await page.goto("/dashboard/assessment");
    await page
      .getByRole("button", {
        name: /Generate Illustrative Assessment|Recompute with Active Consent|Run Assessment|Build|Re-run/i,
      })
      .click();
    await expect(
      page.getByRole("button", { name: /Recompute with Active Consent/i })
    ).toBeVisible({
      timeout: 25_000,
    });

    // Queue referral while offline, then flush when back online
    await page.goto("/dashboard/applications");
    await page.getByRole("button", { name: /Test Offline/i }).click();
    await page.getByRole("button", { name: /Prepare Referral/i }).click();
    const confirmBtn = page
      .getByRole("dialog")
      .getByRole("button", { name: /Confirm|Submit|Send/i });
    if (await confirmBtn.isVisible().catch(() => false)) {
      await confirmBtn.click();
    }
    await expect(page.getByText(/offline|Saved on phone/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await page.getByRole("button", { name: /Go Online/i }).click();
    await expect(
      page.getByText(/Waiting for officer review|NEEDS_OFFICER|Needs Officer|Under Review/i).first()
    ).toBeVisible({
      timeout: 20_000,
    });
  });

  test("officer & admin sign in via /officer/login Firebase Auth, decide cases (>= 15 char reason), and inspect audit log", async ({
    page,
  }) => {
    test.setTimeout(90_000);

    // 1. Sign in as Officer via Firebase Auth email+password on /officer/login (zero quick-demo buttons)
    await page.goto("/officer/login");
    await expect(page.getByRole("button", { name: /Quick Demo/i })).toHaveCount(0);
    await page.locator("#officer-email").fill(TEST_OFFICER_EMAIL);
    await page.locator("#officer-password").fill(TEST_FIXTURE_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/officer\/(dashboard|queue)/, {
      timeout: 15_000,
    });

    // 2. Open NEEDS_OFFICER seeded case (case2) and test <15 char reason validation + Approve
    await page.goto("/officer/cases/33333333-3333-4333-8333-333333333302");
    await expect(
      page.getByRole("heading", { name: /Officer Decision Panel/i })
    ).toBeVisible({ timeout: 15_000 });

    const reasonBox = page.locator("#decision-reason");
    await reasonBox.fill("Too short");
    await page.getByRole("button", { name: /^Approve/i }).click();
    await expect(page.getByText(/at least 15 characters/i)).toBeVisible();

    await reasonBox.fill(
      "Verified steady monthly inflows and electricity bill history."
    );
    await page.getByRole("button", { name: /^Approve/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Confirm & Submit/i })
      .click();
    await expect(page.getByText(/Decision recorded/i)).toBeVisible({
      timeout: 15_000,
    });

    // 3. Reject overdue seeded case (case6)
    await page.goto("/officer/cases/33333333-3333-4333-8333-333333333306");
    await page
      .locator("#decision-reason")
      .fill("High credit utilisation and overdue SLA follow-up required.");
    await page.getByRole("button", { name: /^Reject/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Confirm & Submit/i })
      .click();
    await expect(page.getByText(/Decision recorded/i)).toBeVisible({
      timeout: 15_000,
    });

    // 4. Sign in as Admin on /officer/login and inspect Audit Log
    await page.goto("/officer/login");
    const signOutBtn = page.getByRole("button", { name: /Sign Out/i });
    if (await signOutBtn.isVisible().catch(() => false)) {
      await signOutBtn.click();
    }
    await page.locator("#officer-email").fill(TEST_ADMIN_EMAIL);
    await page.locator("#officer-password").fill(TEST_FIXTURE_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/(admin\/dashboard|officer\/audit)/, {
      timeout: 15_000,
    });

    await page.goto("/officer/audit");
    await expect(
      page.getByText(/Append-Only Immutable Audit Log/i)
    ).toBeVisible({ timeout: 15_000 });
  });

  test("borrower signup (/register), reload session persistence, logout, email/password signin, and staff role rejection", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const uniqueEmail = `qa-user-${Date.now()}@example.test`;

    // 1. Register new borrower via Firebase Auth + Firestore profile
    await page.goto("/register");
    await page.locator("#reg-fullname").fill("Kavita Swain");
    await page.locator("#reg-email").fill(uniqueEmail);
    await page.locator("#reg-password").fill("CreditSetu@2026");
    await page.locator("#reg-mobile").fill("9123456789");
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(page.getByText(/Kavita Swain/i).first()).toBeVisible({
      timeout: 15_000,
    });

    // 2. Reload page and verify Firebase Auth session persists
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(page.getByText(/Kavita Swain/i).first()).toBeVisible({
      timeout: 15_000,
    });

    // 3. Logout via mobile menu and sign back in using Email + Password
    const openMenuBtn = page.getByRole("button", { name: /Open navigation menu/i });
    if (await openMenuBtn.isVisible().catch(() => false)) {
      await openMenuBtn.click();
    }
    await page.getByRole("button", { name: /Logout/i }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    await page.locator("#login-email").fill(uniqueEmail);
    await page.locator("#login-password").fill("CreditSetu@2026");
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(page.getByText(/Kavita Swain/i).first()).toBeVisible({
      timeout: 15_000,
    });

    // 4. Logout via /dashboard/settings and verify borrower cannot enter /officer/login
    await page.goto("/dashboard/settings");
    await page.getByRole("button", { name: /Logout|Sign Out/i }).last().click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    await page.goto("/officer/login");
    await page.locator("#officer-email").fill(uniqueEmail);
    await page.locator("#officer-password").fill("CreditSetu@2026");
    await page.locator('button[type="submit"]').click();
    await expect(
      page.getByText(/does not have an officer or admin role claim/i)
    ).toBeVisible({ timeout: 15_000 });
  });

  test("google sign-in via /register and /login against Firebase Auth Emulator (onboarding, session persistence, repeat login idempotency, staff block)", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const uniqueGoogleEmail = `google-qa-${Date.now()}@example.com`;

    // 1. Click "Sign up with Google" on /register -> interact with Auth Emulator popup
    await page.goto("/register");
    const popupPromise = page.waitForEvent("popup");
    await page.getByTestId("google-signin-button").click();
    const popup = await popupPromise;
    await popup.waitForLoadState("load");

    const addNewBtn = popup.getByRole("button", { name: /Add new account/i });
    await addNewBtn.waitFor({ state: "visible", timeout: 15_000 });
    await addNewBtn.click();

    await popup.locator("#email-input, input[type='email']").first().fill(uniqueGoogleEmail);
    await popup
      .locator("#display-name-input, input[name='displayName']")
      .first()
      .fill("Priya Senapati")
      .catch(() => null);
    await popup
      .getByRole("button", { name: /Sign in with Google/i })
      .click();

    // 2. Lands on /dashboard with "Complete your borrower profile" gate
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(
      page.getByText(/Complete your borrower profile/i)
    ).toBeVisible({ timeout: 15_000 });

    await page.locator("#complete-mobile").fill("9876504321");
    await page.locator("#complete-category").selectOption("vendor");
    await page
      .getByRole("button", { name: /Save & Continue to Dashboard/i })
      .click();

    // Onboarding unlocks dashboard and persists across reload
    await expect(page.getByText(/Priya Senapati/i).first()).toBeVisible({
      timeout: 15_000,
    });
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(page.getByText(/Priya Senapati/i).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByText(/Complete your borrower profile/i)
    ).toHaveCount(0);

    // 3. Logout and sign back in via "Continue with Google" on /login -> verify i18n labels & no onboarding repeat
    const openMenuBtn = page.getByRole("button", { name: /Open navigation menu/i });
    await openMenuBtn.waitFor({ state: "visible", timeout: 10_000 }).catch(() => null);
    if (await openMenuBtn.isVisible().catch(() => false)) {
      await openMenuBtn.click();
    }
    await page.getByRole("button", { name: /Logout/i }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    // Check Hindi and Odia Google button translations on /login
    await page.getByRole("button", { name: "हिंदी" }).click();
    await expect(page.getByTestId("google-signin-button")).toContainText(
      /Google से जारी रखें/
    );
    await page.getByRole("button", { name: "ଓଡ଼ିଆ" }).click();
    await expect(page.getByTestId("google-signin-button")).toContainText(
      /Google ସହିତ ଜାରି ରଖନ୍ତୁ/
    );
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByTestId("google-signin-button")).toContainText(
      /Continue with Google/
    );

    const loginPopupPromise = page.waitForEvent("popup");
    await page.getByTestId("google-signin-button").click();
    const loginPopup = await loginPopupPromise;
    await loginPopup.waitForLoadState("load");
    const reuseAccount = loginPopup
      .locator("li, .js-reuse-account")
      .filter({ hasText: uniqueGoogleEmail })
      .first();
    await reuseAccount.waitFor({ state: "visible", timeout: 15_000 });
    await reuseAccount.click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(page.getByText(/Priya Senapati/i).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByText(/Complete your borrower profile/i)
    ).toHaveCount(0);

    // 4. Google borrower is blocked from /officer/dashboard and /admin/dashboard and /officer/login
    await page.goto("/officer/dashboard");
    await expect(
      page.getByText(/Officer or Admin Role Required/i).first()
    ).toBeVisible({ timeout: 15_000 });

    await page.goto("/admin/dashboard");
    await expect(
      page.getByText(/Admin Role Required/i).first()
    ).toBeVisible({ timeout: 15_000 });

    await page.goto("/officer/login");
    const signOutExisting = page.getByRole("button", { name: /Sign Out/i });
    if (await signOutExisting.isVisible().catch(() => false)) {
      await signOutExisting.click();
    }
    const staffPopupPromise = page.waitForEvent("popup");
    await page.getByTestId("google-signin-button").click();
    const staffPopup = await staffPopupPromise;
    await staffPopup.waitForLoadState("load");
    const staffReuseAccount = staffPopup
      .locator("li, .js-reuse-account")
      .filter({ hasText: uniqueGoogleEmail })
      .first();
    await staffReuseAccount.waitFor({ state: "visible", timeout: 15_000 });
    await staffReuseAccount.click();
    await staffPopup.waitForEvent("close").catch(() => null);
    await expect(
      page.getByText(/does not have an officer or admin role claim/i)
    ).toBeVisible({ timeout: 15_000 });
  });
});
