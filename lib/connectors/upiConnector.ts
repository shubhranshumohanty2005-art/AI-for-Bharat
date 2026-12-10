import { getPersonaByRef } from "@/data/personas";
import type { ConnectorResult } from "@/lib/contracts";
import { executeConnectorCall } from "@/lib/connectors/runner";
import type {
  ConnectorOptions,
  ConsentArtefact,
  ConsentArtefactRequest,
  UpiAccountAggregatorConnector,
  UpiTransactionSummary,
} from "@/lib/connectors/types";

export class MockUpiAccountAggregatorConnector
  implements UpiAccountAggregatorConnector
{
  public readonly name = "upi-account-aggregator";

  constructor(private readonly defaults?: ConnectorOptions) {}

  async createConsentArtefact(
    req: ConsentArtefactRequest,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<ConsentArtefact>> {
    const merged = { ...this.defaults, ...options };
    return executeConnectorCall(
      `${this.name}.createConsentArtefact`,
      () => {
        if (!req.consentId || !req.userId || req.scopes.length === 0) {
          throw new Error("INVALID_CONSENT_ARTEFACT_REQUEST");
        }
        const suffix = req.consentId.slice(0, 8);
        return {
          artefactId: `aa-artefact-${suffix}`,
          consentId: req.consentId,
          userId: req.userId,
          aaHandle: "creditsetu-sandbox@anumati-mock",
          fiuId: "creditsetu-lite-fiu-mock",
          scopes: [...req.scopes],
          status: "ACTIVE",
          createdAt: req.validFrom,
          expiresAt: req.validTo,
          synthetic: true,
        };
      },
      merged
    );
  }

  async fetchTransactionSummary(
    personaRef: string,
    artefactId: string,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<UpiTransactionSummary>> {
    const merged = { ...this.defaults, ...options };
    return executeConnectorCall(
      `${this.name}.fetchTransactionSummary`,
      () => {
        if (!artefactId) {
          throw new Error("MISSING_CONSENT_ARTEFACT");
        }
        const persona = getPersonaByRef(personaRef);
        if (!persona) {
          throw new Error(`PERSONA_NOT_FOUND: ${personaRef}`);
        }
        return {
          personaRef: persona.ref,
          artefactId,
          months: persona.upiMonthly.map((m) => ({
            ...m,
            counterparties: [...m.counterparties],
            categories: [...m.categories],
          })),
          ledgerMonths: persona.ledgerMonthly.map((m) => ({
            ...m,
            counterparties: [...m.counterparties],
            categories: [...m.categories],
          })),
          billPayments: {
            ...persona.billPayments,
            categories: [...persona.billPayments.categories],
          },
          fetchedAt: new Date().toISOString(),
          synthetic: true,
        };
      },
      merged
    );
  }
}
