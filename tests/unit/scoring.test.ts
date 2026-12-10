import { describe, expect, it } from "vitest";
import { getPersonaByRef, PERSONAS } from "@/data/personas";
import { type ConsentScope, ReasonCode } from "@/lib/contracts";
import {
  buildProfileFromPersona,
  computeCashflowProfile,
  hasLedgerUpiContradiction,
  scoreToBand,
} from "@/lib/scoring/engine";

const ALL_DATA_SOURCES: ConsentScope[] = [
  "upi_summary",
  "ledger",
  "bill_payments",
];

const FIXED_TS = "2026-04-01T10:00:00.000Z";

describe("PERSONAS fixture catalog", () => {
  it("contains at least 8 synthetic personas with required slugs", () => {
    expect(PERSONAS.length).toBeGreaterThanOrEqual(8);
    const expectedRefs = [
      "gig-rider",
      "veg-vendor",
      "shg-member",
      "college-student",
      "small-farmer",
      "tailor-shopkeeper",
      "domestic-worker",
      "inconsistent-data",
    ];
    for (const ref of expectedRefs) {
      const persona = getPersonaByRef(ref);
      expect(persona).toBeDefined();
      expect(persona?.synthetic).toBe(true);
      if (ref === "inconsistent-data") {
        expect(persona?.upiMonthly.length).toBeLessThan(3);
      } else {
        expect(persona?.upiMonthly.length).toBeGreaterThanOrEqual(6);
        expect(persona?.upiMonthly.length).toBeLessThanOrEqual(12);
      }
    }
    expect(getPersonaByRef("does-not-exist")).toBeUndefined();
  });
});

describe("scoreToBand boundary mapping", () => {
  it("maps exact boundary values to EARLY, BUILDING, READY, STRONG", () => {
    expect(scoreToBand(0)).toBe("EARLY");
    expect(scoreToBand(39)).toBe("EARLY");
    expect(scoreToBand(40)).toBe("BUILDING");
    expect(scoreToBand(59)).toBe("BUILDING");
    expect(scoreToBand(60)).toBe("READY");
    expect(scoreToBand(79)).toBe("READY");
    expect(scoreToBand(80)).toBe("STRONG");
    expect(scoreToBand(100)).toBe("STRONG");
  });
});

describe("computeCashflowProfile & buildProfileFromPersona golden outputs", () => {
  it("scores gig-rider as STRONG with NO_CREDIT_HISTORY", () => {
    const profile = buildProfileFromPersona(
      "user-1",
      "gig-rider",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(true);
    expect(profile.degraded).toBe(false);
    expect(profile.monthsAnalyzed).toBe(9);
    expect(profile.score).toBe(93);
    expect(profile.band).toBe("STRONG");
    expect(profile.bureauScenario).toBe("NO_RECORD");
    expect(profile.reasons).toEqual([
      { code: ReasonCode.NO_CREDIT_HISTORY, weight: 0.15, direction: "neutral" },
    ]);
    expect(profile.subScores).toHaveLength(5);
    expect(profile.synthetic).toBe(true);
  });

  it("scores veg-vendor as BUILDING with THIN_FILE, HIGH_OUTFLOW_RATIO, IRREGULAR_SAVINGS", () => {
    const profile = buildProfileFromPersona(
      "user-2",
      "veg-vendor",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(true);
    expect(profile.score).toBe(52);
    expect(profile.band).toBe("BUILDING");
    expect(profile.bureauScenario).toBe("THIN_FILE");
    const codes = profile.reasons.map((r) => r.code);
    expect(codes).toContain(ReasonCode.THIN_FILE);
    expect(codes).toContain(ReasonCode.HIGH_OUTFLOW_RATIO);
    expect(codes).toContain(ReasonCode.IRREGULAR_SAVINGS);
  });

  it("scores shg-member as STRONG with 100% savings regularity", () => {
    const profile = buildProfileFromPersona(
      "user-3",
      "shg-member",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(true);
    expect(profile.score).toBe(87);
    expect(profile.band).toBe("STRONG");
    const savings = profile.subScores?.find(
      (s) => s.factor === "savings_regularity"
    );
    expect(savings?.rawScore).toBe(100);
    expect(profile.reasons.map((r) => r.code)).toEqual([
      ReasonCode.NO_CREDIT_HISTORY,
    ]);
  });

  it("scores college-student as EARLY with THIN_FILE and MANY_ENQUIRIES", () => {
    const profile = buildProfileFromPersona(
      "user-4",
      "college-student",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(true);
    expect(profile.score).toBe(25);
    expect(profile.band).toBe("EARLY");
    const codes = profile.reasons.map((r) => r.code);
    expect(codes).toContain(ReasonCode.THIN_FILE);
    expect(codes).toContain(ReasonCode.MANY_ENQUIRIES);
    expect(codes).toContain(ReasonCode.LOW_INCOME_STABILITY);
    expect(codes).toContain(ReasonCode.HIGH_OUTFLOW_RATIO);
    expect(codes).toContain(ReasonCode.MISSED_BILL_PAYMENTS);
  });

  it("scores small-farmer as BUILDING with seasonal LOW_INCOME_STABILITY", () => {
    const profile = buildProfileFromPersona(
      "user-5",
      "small-farmer",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(true);
    expect(profile.monthsAnalyzed).toBe(12);
    expect(profile.score).toBe(48);
    expect(profile.band).toBe("BUILDING");
    const codes = profile.reasons.map((r) => r.code);
    expect(codes).toContain(ReasonCode.NO_CREDIT_HISTORY);
    expect(codes).toContain(ReasonCode.LOW_INCOME_STABILITY);
    expect(codes).toContain(ReasonCode.IRREGULAR_SAVINGS);
  });

  it("scores tailor-shopkeeper as EARLY with LOW_SCORE risks", () => {
    const profile = buildProfileFromPersona(
      "user-6",
      "tailor-shopkeeper",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(true);
    expect(profile.bureauScenario).toBe("LOW_SCORE");
    expect(profile.score).toBe(36);
    expect(profile.band).toBe("EARLY");
    const codes = profile.reasons.map((r) => r.code);
    expect(codes).toContain(ReasonCode.HIGH_OUTFLOW_RATIO);
    expect(codes).toContain(ReasonCode.MISSED_BILL_PAYMENTS);
    expect(codes).toContain(ReasonCode.HIGH_UTILISATION);
    expect(codes).toContain(ReasonCode.MANY_ENQUIRIES);
  });

  it("scores domestic-worker as READY due to steady low-amount savings", () => {
    const profile = buildProfileFromPersona(
      "user-7",
      "domestic-worker",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(true);
    expect(profile.score).toBe(77);
    expect(profile.band).toBe("READY");
    const codes = profile.reasons.map((r) => r.code);
    expect(codes).toContain(ReasonCode.NO_CREDIT_HISTORY);
    expect(codes).toContain(ReasonCode.LOW_TXN_DIVERSITY);
    expect(codes).not.toContain(ReasonCode.HIGH_OUTFLOW_RATIO);
  });

  it("handles inconsistent-data F5 drill (<3 months and contradictory entries)", () => {
    const persona = getPersonaByRef("inconsistent-data")!;
    expect(
      hasLedgerUpiContradiction(persona.upiMonthly, persona.ledgerMonthly)
    ).toBe(true);

    const profile = buildProfileFromPersona(
      "user-8",
      "inconsistent-data",
      ALL_DATA_SOURCES,
      { builtAt: FIXED_TS }
    );
    expect(profile.dataSufficient).toBe(false);
    expect(profile.score).toBeNull();
    expect(profile.band).toBeNull();
    expect(profile.monthsAnalyzed).toBe(2);
    expect(profile.degraded).toBe(false);
    expect(profile.reasons).toEqual([
      { code: ReasonCode.INSUFFICIENT_DATA, weight: 1, direction: "negative" },
    ]);
  });
});

describe("F5 insufficient data and honest partial-source degradation", () => {
  it("returns INSUFFICIENT_DATA when fewer than 2 data sources are consented", () => {
    const singleSource = buildProfileFromPersona(
      "user-1",
      "gig-rider",
      ["upi_summary", "assisted_help"],
      { builtAt: FIXED_TS }
    );
    expect(singleSource.dataSufficient).toBe(false);
    expect(singleSource.score).toBeNull();
    expect(singleSource.band).toBeNull();
    expect(singleSource.degraded).toBe(true);
    expect(singleSource.sourcesUsed).toEqual(["upi_summary"]);
    expect(singleSource.reasons[0]?.code).toBe(ReasonCode.INSUFFICIENT_DATA);

    const zeroSources = buildProfileFromPersona("user-1", "gig-rider", [], {
      builtAt: FIXED_TS,
    });
    expect(zeroSources.dataSufficient).toBe(false);
    expect(zeroSources.score).toBeNull();
    expect(zeroSources.degraded).toBe(false);
  });

  it("returns INSUFFICIENT_DATA when fewer than 3 months are available", () => {
    const result = computeCashflowProfile({
      userId: "u-short",
      personaRef: "custom-short",
      sourcesConsented: ["upi_summary", "bill_payments"],
      upiMonthly: [
        { month: "2026-01", inflow: 20000, outflow: 12000 },
        { month: "2026-02", inflow: 21000, outflow: 12500 },
      ],
      billPayments: { totalBills: 4, onTimeBills: 4 },
      builtAt: FIXED_TS,
    });
    expect(result.dataSufficient).toBe(false);
    expect(result.score).toBeNull();
    expect(result.band).toBeNull();
    expect(result.degraded).toBe(true);
    expect(result.reasons[0]?.code).toBe(ReasonCode.INSUFFICIENT_DATA);
  });

  it("degrades honestly and re-weights when only 2 sources are consented", () => {
    const withoutBills = buildProfileFromPersona(
      "user-1",
      "gig-rider",
      ["upi_summary", "ledger"],
      { builtAt: FIXED_TS }
    );
    expect(withoutBills.dataSufficient).toBe(true);
    expect(withoutBills.degraded).toBe(true);
    expect(withoutBills.score).not.toBeNull();
    const billSub = withoutBills.subScores?.find(
      (s) => s.factor === "bill_consistency"
    );
    expect(billSub?.weight).toBe(0);
    const weightSum =
      withoutBills.subScores?.reduce((sum, s) => sum + s.weight, 0) ?? 0;
    expect(weightSum).toBeCloseTo(1, 3);
  });

  it("throws an explicit error for unknown personaRef", () => {
    expect(() =>
      buildProfileFromPersona("user-x", "unknown-ref", ALL_DATA_SOURCES)
    ).toThrow(/Unknown personaRef/);
  });
});

describe("zero nondeterminism", () => {
  it("produces bit-identical profiles across repeated runs for all 8 personas", () => {
    for (const persona of PERSONAS) {
      const first = buildProfileFromPersona(
        "determinism-user",
        persona.ref,
        ALL_DATA_SOURCES,
        { builtAt: FIXED_TS }
      );
      for (let i = 0; i < 15; i += 1) {
        const next = buildProfileFromPersona(
          "determinism-user",
          persona.ref,
          ALL_DATA_SOURCES,
          { builtAt: FIXED_TS }
        );
        expect(next).toEqual(first);
      }
    }
  });
});
