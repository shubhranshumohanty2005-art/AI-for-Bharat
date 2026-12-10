import { getPersonaByRef } from "@/data/personas";
import type { BureauScenario, ConnectorResult } from "@/lib/contracts";
import { executeConnectorCall } from "@/lib/connectors/runner";
import type {
  BureauLookupResult,
  ConnectorOptions,
  CreditBureauConnector,
} from "@/lib/connectors/types";

function mapScenarioStats(
  scenario: BureauScenario,
  highUtilisation: boolean,
  manyEnquiries: boolean
): {
  bureauScore: number | null;
  activeAccounts: number;
  enquiriesLast90Days: number;
} {
  switch (scenario) {
    case "NO_RECORD":
      return {
        bureauScore: null,
        activeAccounts: 0,
        enquiriesLast90Days: manyEnquiries ? 4 : 0,
      };
    case "THIN_FILE":
      return {
        bureauScore: 645,
        activeAccounts: 1,
        enquiriesLast90Days: manyEnquiries ? 5 : 1,
      };
    case "LOW_SCORE":
      return {
        bureauScore: highUtilisation ? 535 : 570,
        activeAccounts: 3,
        enquiriesLast90Days: manyEnquiries ? 6 : 2,
      };
    case "FAIR_FILE":
      return {
        bureauScore: 730,
        activeAccounts: 2,
        enquiriesLast90Days: manyEnquiries ? 4 : 1,
      };
  }
}

export class MockCreditBureauConnector implements CreditBureauConnector {
  public readonly name = "credit-bureau-mock";

  constructor(private readonly defaults?: ConnectorOptions) {}

  async lookup(
    personaRef: string,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<BureauLookupResult>> {
    const merged = { ...this.defaults, ...options };
    return executeConnectorCall(
      `${this.name}.lookup`,
      () => {
        const persona = getPersonaByRef(personaRef);
        if (!persona) {
          throw new Error(`PERSONA_NOT_FOUND: ${personaRef}`);
        }
        const stats = mapScenarioStats(
          persona.bureauScenario,
          persona.highUtilisation,
          persona.manyEnquiries
        );
        return {
          personaRef: persona.ref,
          scenario: persona.bureauScenario,
          bureauScore: stats.bureauScore,
          activeAccounts: stats.activeAccounts,
          highUtilisation: persona.highUtilisation,
          manyEnquiries: persona.manyEnquiries,
          enquiriesLast90Days: stats.enquiriesLast90Days,
          checkedAt: new Date().toISOString(),
          synthetic: true,
        };
      },
      merged
    );
  }
}
