import type {
  BureauScenario,
  CashflowProfile,
  ConnectorResult,
  ConsentScope,
  SchemeMatch,
  ScoreBand,
} from "@/lib/contracts";
import type { BillPaymentSummary, MonthlyCashflow } from "@/data/personas";

export interface ConnectorOptions {
  /** Disables 200-1200ms mock latency for unit tests. */
  fastMode?: boolean;
  /** Override injected failure probability (defaults to 0.03 = 3%). */
  failRate?: number;
  /** Minimum simulated latency in ms when fastMode is false (default 200). */
  minLatencyMs?: number;
  /** Maximum simulated latency in ms when fastMode is false (default 1200). */
  maxLatencyMs?: number;
  /** Optional deterministic RNG in [0, 1) for tests. */
  rng?: () => number;
}

export interface ConnectorLogEntry<T = unknown> extends ConnectorResult<T> {
  ts: string;
  attempt: number;
  willRetry: boolean;
}

export interface RetryOptions {
  maxRetries?: number;
  retryDelayMs?: number;
  fastMode?: boolean;
  logger?: (entry: ConnectorLogEntry<unknown>) => void;
}

export interface ConsentArtefactRequest {
  userId: string;
  consentId: string;
  scopes: ConsentScope[];
  validFrom: string;
  validTo: string;
}

export interface ConsentArtefact {
  artefactId: string;
  consentId: string;
  userId: string;
  aaHandle: string;
  fiuId: string;
  scopes: ConsentScope[];
  status: "ACTIVE";
  createdAt: string;
  expiresAt: string;
  synthetic: true;
}

export interface UpiTransactionSummary {
  personaRef: string;
  artefactId: string;
  months: MonthlyCashflow[];
  ledgerMonths: MonthlyCashflow[];
  billPayments: BillPaymentSummary;
  fetchedAt: string;
  synthetic: true;
}

export interface UpiAccountAggregatorConnector {
  readonly name: string;
  createConsentArtefact(
    req: ConsentArtefactRequest,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<ConsentArtefact>>;
  fetchTransactionSummary(
    personaRef: string,
    artefactId: string,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<UpiTransactionSummary>>;
}

export interface BureauLookupResult {
  personaRef: string;
  scenario: BureauScenario;
  bureauScore: number | null;
  activeAccounts: number;
  highUtilisation: boolean;
  manyEnquiries: boolean;
  enquiriesLast90Days: number;
  checkedAt: string;
  synthetic: true;
}

export interface CreditBureauConnector {
  readonly name: string;
  lookup(
    personaRef: string,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<BureauLookupResult>>;
}

export interface SchemeEligibilityInput {
  personaRef: string;
  profile?: CashflowProfile | null;
}

export interface SchemeEligibilityConnector {
  readonly name: string;
  evaluate(
    input: SchemeEligibilityInput,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<SchemeMatch[]>>;
}

export interface LenderReferralRequest {
  caseId: string;
  userId: string;
  lenderRef: string;
  score: number | null;
  band: ScoreBand | null;
  requestedAmountInr?: number;
}

export interface LenderReferralResponse {
  externalRef: string;
  lenderRef: string;
  caseId: string;
  acceptedAt: string;
  status: "RECEIVED_BY_LENDER";
  synthetic: true;
}

export interface LenderReferralConnector {
  readonly name: string;
  submitReferral(
    req: LenderReferralRequest,
    options?: ConnectorOptions
  ): Promise<ConnectorResult<LenderReferralResponse>>;
}

export interface ConnectorRegistry {
  upi: UpiAccountAggregatorConnector;
  bureau: CreditBureauConnector;
  scheme: SchemeEligibilityConnector;
  referral: LenderReferralConnector;
}
