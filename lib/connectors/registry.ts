import { MockCreditBureauConnector } from "@/lib/connectors/bureauConnector";
import { MockLenderReferralConnector } from "@/lib/connectors/referralConnector";
import {
  clearConnectorLogs,
  getConnectorLogs,
  runConnectorWithRetry,
} from "@/lib/connectors/runner";
import { RuleBasedSchemeEligibilityConnector } from "@/lib/connectors/schemeConnector";
import type { ConnectorOptions, ConnectorRegistry } from "@/lib/connectors/types";
import { MockUpiAccountAggregatorConnector } from "@/lib/connectors/upiConnector";

/**
 * Single composition root for external connectors.
 * Swapping any mock connector for a live API implementation only requires
 * replacing the concrete class instantiated here.
 */
export function createConnectorRegistry(
  defaultOptions?: ConnectorOptions
): ConnectorRegistry {
  return {
    upi: new MockUpiAccountAggregatorConnector(defaultOptions),
    bureau: new MockCreditBureauConnector(defaultOptions),
    scheme: new RuleBasedSchemeEligibilityConnector(defaultOptions),
    referral: new MockLenderReferralConnector(defaultOptions),
  };
}

export const connectors: ConnectorRegistry = createConnectorRegistry();

export {
  clearConnectorLogs,
  getConnectorLogs,
  runConnectorWithRetry,
};
export type * from "@/lib/connectors/types";
