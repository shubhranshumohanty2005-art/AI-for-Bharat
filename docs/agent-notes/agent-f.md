# Agent F — Data, Scoring & Connectors Notes

## Owned Files Implemented
- `data/personas.ts`: 8 synthetic persona fixtures (`PERSONAS` and `getPersonaByRef`), all marked `synthetic: true`:
  - `gig-rider` (9 months, `NO_RECORD`, STRONG cash flow)
  - `veg-vendor` (8 months, `THIN_FILE`, BUILDING cash flow)
  - `shg-member` (10 months, `NO_RECORD`, STRONG regular savings)
  - `college-student` (6 months, `THIN_FILE`, `manyEnquiries: true`, EARLY cash flow)
  - `small-farmer` (12 months, `NO_RECORD`, seasonal income, BUILDING cash flow)
  - `tailor-shopkeeper` (9 months, `LOW_SCORE`, `highUtilisation: true`, `manyEnquiries: true`, EARLY cash flow)
  - `domestic-worker` (8 months, `NO_RECORD`, steady low-amount savings, READY cash flow)
  - `inconsistent-data` (2 months, `NO_RECORD`, contradictory UPI vs ledger entries — F5 drill)
- `lib/scoring/engine.ts`:
  - `computeCashflowProfile` and `buildProfileFromPersona` compute a deterministic 0-100 Cash-Flow Readiness score using a weighted sum:
    - `income_stability` (30%): coefficient of variation of monthly inflow
    - `inflow_outflow_ratio` (25%): aggregate outflow/inflow ratio mapped linearly from `[0.50, 1.05]` to `[100, 0]`
    - `savings_regularity` (20%): fraction of months with positive net savings
    - `bill_consistency` (15%): on-time bills / total bills
    - `txn_diversity` (10%): distinct counterparties and categories
  - Bands (`scoreToBand`): `0-39` `EARLY`, `40-59` `BUILDING`, `60-79` `READY`, `80-100` `STRONG`.
  - F5 Insufficient Data Gate: `< 3` months or `< 2` consented data sources returns `dataSufficient: false`, `score: null`, `band: null`, `ReasonCode.INSUFFICIENT_DATA`, and `degraded: true` when partial sources are present.
  - Honest Partial-Source Degradation: with 2 of 3 data sources consented, `degraded: true` is set and active factor weights are re-normalized to sum to `1.0`.
- `lib/connectors/`:
  - `types.ts`: clean TypeScript interfaces (`UpiAccountAggregatorConnector`, `CreditBureauConnector`, `SchemeEligibilityConnector`, `LenderReferralConnector`, `ConnectorRegistry`)
  - `runner.ts`: `executeConnectorCall` (200-1200ms configurable latency with `fastMode`, 3% configurable failure injection), `runConnectorWithRetry`, and structured `ConnectorResult<T>` ring-buffer logging (`getConnectorLogs`, `clearConnectorLogs`)
  - `upiConnector.ts`: `MockUpiAccountAggregatorConnector` (`createConsentArtefact`, `fetchTransactionSummary`)
  - `bureauConnector.ts`: `MockCreditBureauConnector` (`lookup`)
  - `schemeConnector.ts`: `RuleBasedSchemeEligibilityConnector` with PM SVANidhi-style, Mudra-style, and SHG-bank-linkage-style rules (`criteriaMet`, `criteriaMissing`, `"May be eligible"` wording, `synthetic: true`)
  - `referralConnector.ts`: `MockLenderReferralConnector` (`submitReferral` returning `SYN-*` synthetic external reference)
  - `registry.ts`: single composition root (`createConnectorRegistry`, default `connectors`) so swapping to live APIs only requires editing `lib/connectors/registry.ts`.
- `tests/unit/scoring.test.ts` & `tests/unit/connectors.test.ts`: Vitest suites covering golden outputs for all 8 personas, F5 insufficient data, band boundaries, zero nondeterminism, connector interfaces, scheme rules, and retry/logging behavior.

## Integration Notes for Other Agents
- Import `buildProfileFromPersona`, `computeCashflowProfile`, `scoreToBand` from `@/lib/scoring/engine`.
- Import `PERSONAS`, `getPersonaByRef` from `@/data/personas`.
- Import `connectors`, `createConnectorRegistry`, `runConnectorWithRetry`, `getConnectorLogs` from `@/lib/connectors/registry`.
- For unit/integration tests where speed is desired, pass `{ fastMode: true }` via `createConnectorRegistry({ fastMode: true })` or per-call options.
