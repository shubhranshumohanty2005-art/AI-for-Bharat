import { expect, test } from "@playwright/test";

test.describe("CreditSetu Lite Smoke Suite", () => {
  test("3 personas x 3 languages (en, hi, or) + F5 insufficient data + assisted mode + withdraw consent", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    // 1. Persona 1: veg-vendor in English + Assisted Mode + Withdraw Consent
    await page.goto("/");
    await expect(page.getByText("SYNTHETIC DATA").first()).toBeVisible();

    // Start Assisted Mode
    await page.getByRole("button", { name: /CSC \/ Family Helper/i }).click();
    await page.getByLabel(/Helper ID/i).fill("CSC-OD-104");
    await page.getByLabel(/Centre code/i).fill("OD-CTC-104");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Start Assisted Session/i }).click();
    await expect(page.getByText("Assisted by CSC-OD-104")).toBeVisible();

    // Choose veg-vendor + Quick Demo Sign-In
    await page.getByRole("button", { name: /Lakshmi Devi/i }).click();
    await page.getByRole("button", { name: /Quick Demo Sign-In/i }).click();

    // Consent screen
    await page.getByRole("button", { name: /I agree & continue/i }).click();

    // SayIt screen
    await page.getByLabel(/Type your question instead/i).fill("Why was my loan delayed?");
    await page.getByRole("button", { name: /Check my readiness/i }).click();

    // CheckIt screen
    await expect(page.getByText(/Check it — Simple Explanation/i)).toBeVisible();
    await page.getByRole("button", { name: /See Readiness & Next Steps/i }).click();

    // Result screen
    await expect(page.getByText(/Your Cash-Flow Readiness & Plan/i)).toBeVisible();
    await expect(page.getByRole("progressbar")).toBeVisible();

    // Mid-journey Withdraw Consent
    await page.getByRole("button", { name: /Withdraw Consent/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /Yes, withdraw consent/i }).click();
    await expect(page.getByRole("heading", { name: /Consent withdrawn/i })).toBeVisible();

    // End assisted session
    await page.getByRole("button", { name: /End assisted mode/i }).click();
    await expect(page.getByText("Assisted by CSC-OD-104")).toBeHidden();

    // 2. Persona 2: shg-member in Hindi (hi) -> full submit to Timeline
    await page.getByRole("button", { name: /नई जाँच शुरू करें|Start New Check/i }).click();
    await page.locator('header [aria-label*="Language"], header [aria-label*="भाषा"]').getByRole("button", { name: "हिन्दी" }).click();
    await page.getByRole("button", { name: /Sunita Swain/i }).click();
    await page.getByRole("button", { name: /त्वरित डेमो साइन-इन/i }).click();
    await page.getByRole("button", { name: /मैं सहमत हूँ/i }).click();
    await page.getByRole("button", { name: /मेरा लोन क्यों अस्वीकार हुआ/i }).click();
    await page.getByRole("button", { name: /मेरी तैयारी जाँचें/i }).click();
    await expect(page.getByText(/जाँचें — सरल भाषा में विवरण/i)).toBeVisible();
    await page.getByRole("button", { name: /तैयारी और अगले कदम देखें/i }).click();
    await page.getByRole("button", { name: /अधिकारी समीक्षा के लिए भेजें/i }).click();
    await expect(page.getByText(/आवेदन स्थिति समयरेखा/i)).toBeVisible();

    // 3. Persona 3: inconsistent-data (F5) in Odia (or) with both_fail simulation
    await page.getByRole("button", { name: /नई जाँच शुरू करें|Start New Check/i }).click();
    await page.locator('header [aria-label]').getByRole("button", { name: "ଓଡ଼ିଆ" }).click();
    await page.getByRole("button", { name: /Demo Drill Applicant/i }).click();
    await page.locator("#simulate-failure-select").selectOption("both_fail");
    await page.getByRole("button", { name: /ତ୍ୱରିତ ଡେମୋ ସାଇନ୍-ଇନ୍/i }).click();
    await page.getByRole("button", { name: /ମୁଁ ସହମତ/i }).click();
    await page.getByRole("button", { name: /ମୋତେ ଲୋନ୍ କାହିଁକି ମିଳିଲା ନାହିଁ/i }).click();
    await page.getByRole("button", { name: /ମୋ ପ୍ରସ୍ତୁତି ଯାଞ୍ଚ କରନ୍ତୁ/i }).click();
    await expect(page.getByText(/ଜଣେ ଅଧିକାରୀ ଏହାକୁ ସମୀକ୍ଷା କରିବେ/i)).toBeVisible();
    await page.getByRole("button", { name: /ପ୍ରସ୍ତୁତି ଓ ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ ଦେଖନ୍ତୁ/i }).click();
    await expect(page.getByText(/ଅପର୍ଯ୍ୟାପ୍ତ ତଥ୍ୟ/i)).toBeVisible();
  });

  test("offline-then-online referral sync simulation", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Ramesh Nayak/i }).click();
    await page.getByRole("button", { name: /Quick Demo Sign-In/i }).click();
    await page.getByRole("button", { name: /I agree & continue/i }).click();
    await page.getByRole("button", { name: /Why was my loan rejected/i }).click();
    await page.getByRole("button", { name: /Check my readiness/i }).click();
    await page.getByRole("button", { name: /See Readiness & Next Steps/i }).click();

    // Simulate Offline via shell button
    await page.getByRole("button", { name: /Test Offline/i }).click();
    await page.getByRole("button", { name: /Send for Officer Review/i }).click();
    await expect(
      page.getByText(/Saved on phone, will send when network returns/i)
    ).toBeVisible();

    // Restore Online & verify automatic flush to Timeline
    await page.getByRole("button", { name: /Go Online/i }).click();
    await expect(page.getByText(/Application Status Timeline/i)).toBeVisible({
      timeout: 10000,
    });
  });

  test("officer queue approve & reject with >= 15 char reason + admin audit view", async ({
    page,
  }) => {
    await page.goto("/officer");
    await page.getByRole("button", { name: /Demo Officer/i }).click();
    await expect(page.getByRole("heading", { name: /Officer Review Queue/i })).toBeVisible();

    // Open a NEEDS_OFFICER case (seeded case2: 33333333-3333-4333-8333-333333333302)
    await page.goto("/officer/cases/33333333-3333-4333-8333-333333333302");
    await expect(page.getByRole("heading", { name: /Officer Decision Panel/i })).toBeVisible();

    // Check short reason validation (< 15 chars)
    const reasonBox = page.locator("#decision-reason");
    await reasonBox.fill("Too short");
    await page.getByRole("button", { name: /^Approve$/i }).click();
    await expect(
      page.getByText(/at least 15 characters/i)
    ).toBeVisible();

    // Approve with >= 15 chars
    await reasonBox.fill("Verified steady monthly inflows and electricity bill history.");
    await page.getByRole("button", { name: /^Approve$/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Confirm & Submit/i }).click();
    await expect(page.getByText(/Decision recorded/i)).toBeVisible({ timeout: 10000 });

    // Reject overdue seeded case (33333333-3333-4333-8333-333333333306)
    await page.goto("/officer/cases/33333333-3333-4333-8333-333333333306");
    await page
      .locator("#decision-reason")
      .fill("High credit utilisation and overdue SLA follow-up required.");
    await page.getByRole("button", { name: /^Reject$/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Confirm & Submit/i }).click();
    await expect(page.getByText(/Decision recorded/i)).toBeVisible({ timeout: 10000 });

    // Switch to Demo Admin & inspect Audit Log
    await page.getByRole("button", { name: /Switch to Admin/i }).click();
    await page.getByRole("link", { name: /Admin Audit/i }).click();
    await expect(
      page.getByText(/Append-Only Immutable Audit Log/i)
    ).toBeVisible();
  });
});
