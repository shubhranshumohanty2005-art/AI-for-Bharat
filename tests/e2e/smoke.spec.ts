import { expect, test } from "@playwright/test";

test.describe("CreditSetu Lite Firebase Auth & Firestore E2E Smoke Suite", () => {
  test("borrower signs in via Firebase Auth /login, grants consent, runs assessment & AI explainer, and withdraws consent", async ({
    page,
  }) => {
    test.setTimeout(90_000);

    // 1. Landing page renders synthetic disclaimer and links to /login
    await page.goto("/");
    await expect(page.getByText(/SYNTHETIC DATA/i).first()).toBeVisible();

    // 2. Borrower Firebase Auth login via /login seeded demo account tab
    await page.goto("/login?tab=demo");
    const demoTab = page.getByRole("button", { name: /Demo|Quick Demo/i }).first();
    if (await demoTab.isVisible().catch(() => false)) {
      await demoTab.click();
    }

    const demoLoginBtn = page.getByRole("button", {
      name: /Demo|Quick Demo|Continue|Sign In/i,
    });
    await demoLoginBtn.last().click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    // 3. Grant granular consent in Consent Center
    await page.goto("/dashboard/consent");
    await page
      .getByRole("button", { name: /Give Consent|Update Consent|Agree/i })
      .click();
    await expect(page.getByText(/ACTIVE/i).first()).toBeVisible({ timeout: 15_000 });

    // 4. Build Cash-Flow Readiness Assessment
    await page.goto("/dashboard/assessment");
    await page
      .getByRole("button", { name: /Run Assessment|Build|Re-run/i })
      .click();
    await expect(page.getByText(/NOT a real CIBIL score/i)).toBeVisible({
      timeout: 15_000,
    });

    // 5. Ask AI Explainer
    await page.goto("/dashboard/ai-explainer");
    await page
      .getByPlaceholder(/Ask|question|loan/i)
      .fill("Why was my loan delayed?");
    await page.getByRole("button", { name: /Ask|Send/i }).click();
    await expect(page.getByText(/Why was my loan delayed\?/i)).toBeVisible();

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

    await page.goto("/login?tab=demo");
    await page
      .getByRole("button", { name: /Demo|Quick Demo|Continue|Sign In/i })
      .last()
      .click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    await page.goto("/dashboard/consent");
    await page
      .getByRole("button", { name: /Give Consent|Update Consent|Agree/i })
      .click();
    await expect(page.getByText(/ACTIVE/i).first()).toBeVisible({ timeout: 15_000 });

    await page.goto("/dashboard/assessment");
    await page
      .getByRole("button", { name: /Run Assessment|Build|Re-run/i })
      .click();
    await expect(page.getByText(/NOT a real CIBIL score/i)).toBeVisible({
      timeout: 15_000,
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
    await expect(page.getByText(/NEEDS_OFFICER|Needs Officer|Under Review/i).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("officer & admin sign in via /officer/login Firebase Auth, decide cases (>= 15 char reason), and inspect audit log", async ({
    page,
  }) => {
    test.setTimeout(90_000);

    // 1. Sign in as seeded Demo Officer via Firebase Auth on /officer/login
    await page.goto("/officer/login");
    await page.getByRole("button", { name: /Demo Officer/i }).click();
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

    // 4. Sign in as seeded Demo Admin on /officer/login and inspect Audit Log
    await page.goto("/officer/login");
    const signOutBtn = page.getByRole("button", { name: /Sign Out/i });
    if (await signOutBtn.isVisible().catch(() => false)) {
      await signOutBtn.click();
    }
    await page.getByRole("button", { name: /Demo Admin/i }).click();
    await expect(page).toHaveURL(/\/(admin\/dashboard|officer\/audit)/, {
      timeout: 15_000,
    });

    await page.goto("/officer/audit");
    await expect(
      page.getByText(/Append-Only Immutable Audit Log/i)
    ).toBeVisible({ timeout: 15_000 });
  });
});
