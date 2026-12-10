import type { ConnectorResult } from "@/lib/contracts";
import { executeConnectorCall } from "@/lib/connectors/runner";
import type {
  ConnectorOptions,
  LenderReferralConnector,
  LenderReferralRequest,
  LenderReferralResponse,
} from "@/lib/connectors/types";

export class MockLenderReferralConnector implements LenderReferralConnector {
  public readonly name = "lender-referral-mock";

  constructor(private readonly defaults?: ConnectorOptions) {}

  async submitReferral(
    req: LenderReferralRequest,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<LenderReferralResponse>> {
    const merged = { ...this.defaults, ...options };
    return executeConnectorCall(
      `${this.name}.submitReferral`,
      () => {
        if (!req.caseId || !req.userId || !req.lenderRef) {
          throw new Error("INVALID_REFERRAL_REQUEST");
        }
        const caseSuffix = req.caseId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "CASE";
        const lenderTag = req.lenderRef.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6) || "LEND";
        return {
          externalRef: `SYN-${lenderTag}-${caseSuffix}`,
          lenderRef: req.lenderRef,
          caseId: req.caseId,
          acceptedAt: new Date().toISOString(),
          status: "RECEIVED_BY_LENDER",
          synthetic: true,
        };
      },
      merged
    );
  }
}
