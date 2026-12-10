import { beforeEach, describe, expect, it } from "vitest";
import {
  clearConnectorLogs,
  createConnectorRegistry,
  getConnectorLogs,
  runConnectorWithRetry,
} from "@/lib/connectors/registry";
import { buildProfileFromPersona } from "@/lib/scoring/engine";

describe("Connector registry and interfaces (fastMode)", () => {
  const registry = createConnectorRegistry({ fastMode: true, failRate: 0 });

  beforeEach(() => {
    clearConnectorLogs();
  });

  it("creates UPI AA consent artefact and fetches transaction summary", async () => {
    const consentRes = await registry.upi.createConsentArtefact({
      userId: "user-1",
      consentId: "12345678-aaaa-bbbb-cccc-1234567890ab",
      scopes: ["upi_summary", "ledger", "bill_payments"],
      validFrom: "2026-01-01T00:00:00.000Z",
      validTo: "2026-04-01T00:00:00.000Z",
    });

    expect(consentRes.ok).toBe(true);
    expect(consentRes.data?.artefactId).toBe("aa-artefact-12345678");
    expect(consentRes.data?.synthetic).toBe(true);

    const summaryRes = await registry.upi.fetchTransactionSummary(
      "gig-rider",
      consentRes.data!.artefactId
    );
    expect(summaryRes.ok).toBe(true);
    expect(summaryRes.data?.months).toHaveLength(9);
    expect(summaryRes.data?.billPayments.totalBills).toBe(27);
    expect(summaryRes.data?.synthetic).toBe(true);
  });

  it("looks up credit bureau scenarios accurately", async () => {
    const gigBureau = await registry.bureau.lookup("gig-rider");
    expect(gigBureau.ok).toBe(true);
    expect(gigBureau.data?.scenario).toBe("NO_RECORD");
    expect(gigBureau.data?.bureauScore).toBeNull();

    const vegBureau = await registry.bureau.lookup("veg-vendor");
    expect(vegBureau.ok).toBe(true);
    expect(vegBureau.data?.scenario).toBe("THIN_FILE");

    const tailorBureau = await registry.bureau.lookup("tailor-shopkeeper");
    expect(tailorBureau.ok).toBe(true);
    expect(tailorBureau.data?.scenario).toBe("LOW_SCORE");
    expect(tailorBureau.data?.highUtilisation).toBe(true);
    expect(tailorBureau.data?.manyEnquiries).toBe(true);
  });

  it("submits lender referral and returns a synthetic reference ID", async () => {
    const res = await registry.referral.submitReferral({
      caseId: "case-98765432-abcd",
      userId: "user-1",
      lenderRef: "odisha-gramya-bank",
      score: 88,
      band: "STRONG",
      requestedAmountInr: 25000,
    });
    expect(res.ok).toBe(true);
    expect(res.data?.externalRef).toMatch(/^SYN-/);
    expect(res.data?.status).toBe("RECEIVED_BY_LENDER");
    expect(res.data?.synthetic).toBe(true);
  });
});

describe("SchemeEligibilityConnector rules", () => {
  const registry = createConnectorRegistry({ fastMode: true, failRate: 0 });

  it("matches veg-vendor to PM SVANidhi-style and Mudra-style with may-be-eligible wording", async () => {
    const profile = buildProfileFromPersona("u-veg", "veg-vendor", [
      "upi_summary",
      "ledger",
      "bill_payments",
    ]);
    const res = await registry.scheme.evaluate({
      personaRef: "veg-vendor",
      profile,
    });
    expect(res.ok).toBe(true);
    const schemes = res.data!;
    expect(schemes).toHaveLength(3);

    const svanidhi = schemes.find((s) => s.id === "pm-svanidhi-style")!;
    const mudra = schemes.find((s) => s.id === "mudra-shishu-style")!;
    const shg = schemes.find((s) => s.id === "shg-bank-linkage-style")!;

    expect(svanidhi.eligible).toBe(true);
    expect(svanidhi.criteriaMissing).toHaveLength(0);
    expect(svanidhi.mayBeEligibleLabel.toLowerCase()).toContain("may be eligible");
    expect(svanidhi.synthetic).toBe(true);

    expect(mudra.eligible).toBe(true);
    expect(shg.eligible).toBe(false);
    expect(shg.criteriaMissing.length).toBeGreaterThan(0);
  });

  it("matches shg-member to SHG bank-linkage and Mudra-style schemes", async () => {
    const res = await registry.scheme.evaluate({ personaRef: "shg-member" });
    expect(res.ok).toBe(true);
    const shg = res.data!.find((s) => s.id === "shg-bank-linkage-style")!;
    const mudra = res.data!.find((s) => s.id === "mudra-shishu-style")!;
    expect(shg.eligible).toBe(true);
    expect(mudra.eligible).toBe(true);
  });

  it("matches inconsistent-data to zero schemes with explicit missing criteria", async () => {
    const res = await registry.scheme.evaluate({
      personaRef: "inconsistent-data",
    });
    expect(res.ok).toBe(true);
    for (const scheme of res.data!) {
      expect(scheme.eligible).toBe(false);
      expect(scheme.criteriaMissing.length).toBeGreaterThan(0);
      expect(scheme.synthetic).toBe(true);
    }
  });
});

describe("Latency simulation, injected failure, retry wrapper, and structured logs", () => {
  beforeEach(() => {
    clearConnectorLogs();
  });

  it("retries automatically on injected failure and logs structured ConnectorResult entries", async () => {
    const registry = createConnectorRegistry({ fastMode: true });
    // First call simulates failure (roll < 0.03), subsequent calls succeed (roll >= 0.03).
    const rolls = [0.01, 0.5];
    let idx = 0;
    const deterministicRng = () => {
      const value = rolls[idx] ?? 0.5;
      idx += 1;
      return value;
    };

    const result = await runConnectorWithRetry(
      () =>
        registry.bureau.lookup("gig-rider", {
          failRate: 0.03,
          rng: deterministicRng,
        }),
      { maxRetries: 2, fastMode: true }
    );

    expect(result.ok).toBe(true);
    expect(result.data?.scenario).toBe("NO_RECORD");

    const logs = getConnectorLogs();
    expect(logs).toHaveLength(2);
    expect(logs[0]?.ok).toBe(false);
    expect(logs[0]?.willRetry).toBe(true);
    expect(logs[0]?.attempt).toBe(1);
    expect(logs[1]?.ok).toBe(true);
    expect(logs[1]?.willRetry).toBe(false);
    expect(logs[1]?.attempt).toBe(2);
  });

  it("returns failed ConnectorResult when retries are exhausted", async () => {
    const registry = createConnectorRegistry({ fastMode: true, failRate: 1 });
    const result = await runConnectorWithRetry(
      () => registry.bureau.lookup("gig-rider"),
      { maxRetries: 1, fastMode: true }
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain("TRANSIENT_CONNECTOR_ERROR");
    expect(getConnectorLogs()).toHaveLength(2);
  });

  it("simulates 200-1200ms latency when fastMode is disabled", async () => {
    const registry = createConnectorRegistry({ fastMode: false, failRate: 0 });
    const result = await registry.bureau.lookup("gig-rider", {
      minLatencyMs: 200,
      maxLatencyMs: 220,
      rng: () => 0.5,
    });
    expect(result.ok).toBe(true);
    expect(result.latencyMs).toBeGreaterThanOrEqual(200);
    expect(result.latencyMs).toBeLessThanOrEqual(1200);
  });
});
