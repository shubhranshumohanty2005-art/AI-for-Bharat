import { getPersonaByRef, type PersonaFixture } from "@/data/personas";
import type { CashflowProfile, ConnectorResult, SchemeMatch } from "@/lib/contracts";
import { buildProfileFromPersona } from "@/lib/scoring/engine";
import { executeConnectorCall } from "@/lib/connectors/runner";
import type {
  ConnectorOptions,
  SchemeEligibilityConnector,
  SchemeEligibilityInput,
} from "@/lib/connectors/types";

function getSubScore(
  profile: CashflowProfile,
  factor:
    | "income_stability"
    | "inflow_outflow_ratio"
    | "savings_regularity"
    | "bill_consistency"
    | "txn_diversity"
): number {
  const entry = profile.subScores?.find((s) => s.factor === factor);
  return entry?.rawScore ?? 0;
}

function evaluateCriterion(
  passed: boolean,
  metText: string,
  missingText: string,
  criteriaMet: string[],
  criteriaMissing: string[]
): void {
  if (passed) {
    criteriaMet.push(metText);
  } else {
    criteriaMissing.push(missingText);
  }
}

function evaluatePmSvanidhi(
  persona: PersonaFixture,
  profile: CashflowProfile
): SchemeMatch {
  const criteriaMet: string[] = [];
  const criteriaMissing: string[] = [];
  const months = profile.monthsAnalyzed ?? persona.upiMonthly.length;

  evaluateCriterion(
    persona.category === "street_vendor",
    "Street vendor / micro-hawker occupation category",
    "Requires street vendor or urban hawker occupation category",
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    profile.dataSufficient && months >= 3,
    `At least 3 months of verifiable cash-flow history (${months} months)`,
    `Requires at least 3 months of sufficient cash-flow history (found ${months})`,
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    persona.upiMonthly.length >= 3,
    "Active digital UPI receipt footprint (>= 3 months)",
    "Requires active digital UPI transaction footprint (>= 3 months)",
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    profile.score !== null && profile.score >= 40,
    `Cash-flow readiness score >= 40 (${profile.score ?? 0})`,
    `Requires cash-flow readiness score >= 40 (current: ${profile.score ?? "insufficient data"})`,
    criteriaMet,
    criteriaMissing
  );

  const eligible = criteriaMissing.length === 0;
  return {
    id: "pm-svanidhi-style",
    name: "PM SVANidhi-Style Micro-Vendor Working Capital (Synthetic)",
    eligible,
    mayBeEligibleLabel: eligible
      ? "May be eligible — meets indicative synthetic criteria (subject to ULB/lender verification)"
      : "May be eligible after addressing missing criteria (indicative synthetic check)",
    criteriaMet,
    criteriaMissing,
    synthetic: true,
  };
}

function evaluateMudra(
  persona: PersonaFixture,
  profile: CashflowProfile
): SchemeMatch {
  const criteriaMet: string[] = [];
  const criteriaMissing: string[] = [];
  const months = profile.monthsAnalyzed ?? persona.upiMonthly.length;
  const billScore = getSubScore(profile, "bill_consistency");
  const eligibleCategories = new Set([
    "gig_worker",
    "street_vendor",
    "micro_enterprise",
    "shg_member",
    "agriculture",
  ]);

  evaluateCriterion(
    eligibleCategories.has(persona.category),
    `Income-generating micro-enterprise / livelihood activity (${persona.occupation})`,
    "Requires income-generating micro-enterprise, vendor, artisan, or gig livelihood",
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    profile.dataSufficient && months >= 3,
    `Sufficient multi-source cash-flow record (${months} months)`,
    `Requires >= 3 months of multi-source cash-flow data (found ${months})`,
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    profile.score !== null && profile.score >= 50,
    `Cash-flow readiness score >= 50 (${profile.score ?? 0})`,
    `Requires cash-flow readiness score >= 50 (current: ${profile.score ?? "insufficient data"})`,
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    billScore >= 60 && !(persona.bureauScenario === "LOW_SCORE" && persona.highUtilisation),
    "Acceptable bill-payment consistency (>= 60%) without severe utilisation flag",
    "Requires >= 60% on-time bill consistency and no severe credit-utilisation risk",
    criteriaMet,
    criteriaMissing
  );

  const eligible = criteriaMissing.length === 0;
  return {
    id: "mudra-shishu-style",
    name: "Mudra-Style Micro-Enterprise Shishu Loan (Synthetic)",
    eligible,
    mayBeEligibleLabel: eligible
      ? "May be eligible — meets indicative synthetic criteria (subject to bank/NBFC underwriting)"
      : "May be eligible once missing criteria are met (indicative synthetic check)",
    criteriaMet,
    criteriaMissing,
    synthetic: true,
  };
}

function evaluateShgLinkage(
  persona: PersonaFixture,
  profile: CashflowProfile
): SchemeMatch {
  const criteriaMet: string[] = [];
  const criteriaMissing: string[] = [];
  const months = profile.monthsAnalyzed ?? persona.upiMonthly.length;
  const savingsScore = getSubScore(profile, "savings_regularity");
  const billScore = getSubScore(profile, "bill_consistency");

  evaluateCriterion(
    persona.isShgMember,
    "Active Self-Help Group (SHG) member status",
    "Requires active Self-Help Group (SHG) membership",
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    profile.dataSufficient && months >= 6,
    `Minimum 6 months of verified cash-flow & savings history (${months} months)`,
    `Requires >= 6 months of verified cash-flow & savings history (found ${months})`,
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    savingsScore >= 75,
    `Consistent positive monthly savings regularity (${savingsScore}%)`,
    `Requires >= 75% months with positive net savings (current: ${savingsScore}%)`,
    criteriaMet,
    criteriaMissing
  );
  evaluateCriterion(
    billScore >= 80,
    `Strong bill & group-dues consistency (${billScore}%)`,
    `Requires >= 80% on-time bill & group-dues payment consistency (current: ${billScore}%)`,
    criteriaMet,
    criteriaMissing
  );

  const eligible = criteriaMissing.length === 0;
  return {
    id: "shg-bank-linkage-style",
    name: "SHG Bank-Linkage Group Credit Scheme (Synthetic)",
    eligible,
    mayBeEligibleLabel: eligible
      ? "May be eligible — meets indicative synthetic criteria (subject to SHG resolution & bank review)"
      : "May be eligible only for SHG members meeting savings & dues criteria (indicative synthetic check)",
    criteriaMet,
    criteriaMissing,
    synthetic: true,
  };
}

export class RuleBasedSchemeEligibilityConnector
  implements SchemeEligibilityConnector
{
  public readonly name = "scheme-eligibility-rules";

  constructor(private readonly defaults?: ConnectorOptions) {}

  async evaluate(
    input: SchemeEligibilityInput,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<SchemeMatch[]>> {
    const merged = { ...this.defaults, ...options };
    return executeConnectorCall(
      `${this.name}.evaluate`,
      () => {
        const persona = getPersonaByRef(input.personaRef);
        if (!persona) {
          throw new Error(`PERSONA_NOT_FOUND: ${input.personaRef}`);
        }
        const profile =
          input.profile ??
          buildProfileFromPersona("scheme-evaluator", persona.ref, [
            "upi_summary",
            "ledger",
            "bill_payments",
          ]);

        return [
          evaluatePmSvanidhi(persona, profile),
          evaluateMudra(persona, profile),
          evaluateShgLinkage(persona, profile),
        ];
      },
      merged
    );
  }
}
