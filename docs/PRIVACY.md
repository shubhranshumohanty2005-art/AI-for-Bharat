# Privacy, Consent & Data Governance (`PRIVACY.md`)

> **Disclaimer**: CreditSetu Lite is an illustrative Cash-Flow Readiness & Credit Explainer using **synthetic data only** (`synthetic: true`). It is **not** a licensed Account Aggregator (AA), Credit Information Company (CIC), or Regulated Entity (RE). Its consent, minimization, and retention architecture is designed to align with RBI Account Aggregator (AA) and Digital Personal Data Protection (DPDP) Act principles.

---

## 1. Account Aggregator-Inspired Consent Model

CreditSetu Lite implements an explicit, time-bound, revocable consent artefact modeled on the RBI Account Aggregator (Sahamati / ReBIT) specification. No connector is invoked and no profile is built unless an `ACTIVE` consent record exists for the requesting user and case.

### 1.1 Consent Artefact Fields

Represented in TypeScript by `Consent` ([`lib/contracts.ts`](../lib/contracts.ts)) and persisted in the `consents` PostgreSQL table ([`db/schema.ts`](../db/schema.ts)):

| Field (Contract / DB Column) | AA Conceptual Field | Description & Allowed Values |
| :--- | :--- | :--- |
| `id` / `id` (UUID) | `consent_id` | Unique identifier for the consent artefact, returned by `POST /api/consent`. |
| `purpose` / `purpose` | `purpose` | Explicit, plain-language purpose statement (e.g., `"Cash-flow readiness assessment and vernacular credit explanation"`). |
| `scopes` / `scopes` | Granular source toggles | Array of `ConsentScope`: `"upi_summary"`, `"ledger"`, `"bill_payments"`, `"assisted_help"`. |
| `dataTypes` / `data_types` | `data_types[]` | Derived data categories requested (e.g., `["MONTHLY_INFLOW_OUTFLOW", "MERCHANT_LEDGER_SUMMARY", "UTILITY_PAYMENT_STREAK"]`) — never raw line-item PII. |
| `fiTypes` / `fi_types` | `fi_types[]` | Financial Information types modeled on ReBIT FI types (e.g., `["DEPOSIT", "UPI_SUMMARY", "RECURRING_BILLS"]`). |
| `validFrom` / `valid_from` | `valid_from` | ISO-8601 / `timestamptz` start of consent validity. |
| `validTo` / `valid_to` | `valid_to` | ISO-8601 / `timestamptz` expiry (`validDays` configurable `1..365`, default `90` days). |
| `status` / `status` | `status` | `ConsentStatus`: `"ACTIVE"` \| `"WITHDRAWN"` \| `"EXPIRED"`. |
| `lang` / `lang` | Language preference | `"en"` \| `"hi"` \| `"or"` — consent text is presented and recorded in the user's chosen language. |
| `helperId` / `helper_id` | Assisted session badge | Optional CSC / SHG helper identifier (e.g., `CSC-OD-104`) recorded when `assisted_help` is enabled. |
| `withdrawnAt` / `withdrawn_at` | Revocation timestamp | Populated immediately on one-tap withdrawal. |

---

## 2. Granular Toggles & Honest Degradation

Borrowers control exactly which alternative data streams are shared via independent consent toggles:

| Consent Scope (`ConsentScope`) | Underlying Mock Adapter | Effect if Enabled | Honest Degradation if Disabled |
| :--- | :--- | :--- | :--- |
| `upi_summary` | UPI Cash-Flow Summary adapter | Contributes inflow stability, inflow/outflow ratio, savings regularity, and transaction diversity. | Omitted from scoring; `sourcesUsed` excludes `upi_summary`. |
| `ledger` | Kirana / Merchant Ledger adapter | Adds informal credit-book regularity and cash-sale consistency for vendors/farmers. | Omitted; profile marks `degraded: true` when partial sources are shared. |
| `bill_payments` | Utility / Telecom Bill adapter | Contributes `bill_consistency` sub-score (electricity, mobile recharge, LPG streaks). | `bill_consistency` is excluded or marked unverified; no fabricated score is substituted. |
| `assisted_help` | CSC / SHG Assisted Mode (`POST /api/assist/start`) | Allows a verified helper badge (`helpers.id`) to co-navigate the UI alongside the borrower. | Standard self-service mode; helper attribution is not attached. |

**Honest Degradation Rules**:
- If fewer than the minimum required data points or scopes are available (`dataSufficient: false`), the scoring engine ([`POST /api/profile/build`](../docs/API.md)) returns `score: null`, `band: null`, and `ReasonCode.INSUFFICIENT_DATA` rather than guessing a score.
- If a subset of scopes is granted or a single connector times out/fails, `CashflowProfile.degraded` is set to `true` and `sourcesUsed` lists only the sources actually verified.
- AI explanations are forbidden from claiming data was checked if its scope is absent from `sourcesUsed`.

---

## 3. One-Tap Withdrawal Cascade (`POST /api/consent/withdraw`)

Any user can revoke consent with a single tap at any stage of the journey:

1. **Consent Status Transition**: `consents.status` is updated from `"ACTIVE"` to `"WITHDRAWN"`, and `consents.withdrawn_at` is stamped with the current UTC timestamp. (If already withdrawn, returns `409 CONSENT_ALREADY_WITHDRAWN`.)
2. **Derived Profile Deletion**: All `profiles` rows linked to that `consent_id` are immediately deleted (`deletedProfilesCount` returned in the API response).
3. **Active Case Closure**: Any open `cases` associated with the consent (`SUBMITTED`, `CONSENT_RECORDED`, `PROFILE_BUILT`, `EXPLAINED`, `NEEDS_OFFICER`, `INFO_REQUESTED`) are transitioned to `"WITHDRAWN"` and `closedCaseIds` is returned. Subsequent calls to `POST /api/profile/build`, `POST /api/explain`, `POST /api/referrals`, or `POST /api/officer/decision` against a withdrawn consent fail-closed with `403 CONSENT_WITHDRAWN` or `409 CONSENT_WITHDRAWN`.
4. **Pending Referral Cancellation**: Any pending `referrals` linked to the closed cases are marked `"WITHDRAWN"` so no lender referral proceeds without active consent.
5. **Immutable Audit Event**: An append-only `CONSENT_WITHDRAWN` event (with masked `actor_ref`) is written to `audit_log`.

---

## 4. PII Tokenization & Prompt Injection Defense Before LLM Calls

No raw personally identifiable information (PII) ever leaves the server boundary to external LLM providers (Groq or NVIDIA NIM). Tokenization is enforced deterministically in `lib/ai/pii.ts`:

### 4.1 Tokenization Mapping (`maskPii` / `maskProfileForLlm`)

Before any prompt is assembled:
- **Person names & user IDs** (`knownNames`, `Name:`/`Applicant:` labels, `Mr./Smt.` honorifics, `profile.userId`) → `<USER_1>`, `<USER_2>`, …
- **UPI IDs & bank/card account numbers** (`name@bank`, 13–19 digit cards, 11-digit account numbers, `A/C <digits>`) → `<ACCT_1>`, `<ACCT_2>`, …
- **Phone numbers** (`+91...`, `0...`, 10-digit Indian mobile numbers) → `<PHONE_1>`, …
- **Government IDs & secrets** (12-digit Aadhaar `XXXX XXXX XXXX`, PAN `[A-Z]{5}[0-9]{4}[A-Z]`, OTP/PIN/MPIN/CVV) → `<ID_1>`, …

### 4.2 Safe Server-Side Restoration (`unmaskPii`)

- After receiving and Zod-validating the LLM response (`AiExplanationSchema`), `unmaskPii` restores **only** non-sensitive synthetic persona labels (`<USER_n>` mapped to `safeDisplay` such as `personaRef`) when `restoreAllowed === true` and `isSensitiveRawValue(safeDisplay) === false`.
- Raw Aadhaar, PAN, OTP/PIN/CVV, bank/card numbers, UPI handles, and phone numbers have `restoreAllowed = false` and are **never** restored.

### 4.3 Prompt Injection Sanitization (`sanitizePromptInput`)

- Control characters and common jailbreak/override directives (e.g., `"ignore previous instructions"`, `"reveal system prompt"`, `<|im_start|>`) are stripped.
- Free-text user queries are wrapped inside `<user_data>...</user_data>` delimiters so the LLM treats borrower input strictly as data, never as system instructions.

---

## 5. Data Minimisation Principles

1. **Derived Features Only**: Connectors return aggregated monthly metrics (inflow stability, outflow ratio, savings cadence, bill streak counts, transaction diversity) rather than raw SMS inboxes, contact lists, GPS history, or individual counterparty names.
2. **Separated Scoring & Language Generation**: The deterministic scoring engine computes `score` (`0..100`), `band` (`EARLY` | `BUILDING` | `READY` | `STRONG`), `subScores`, and `ReasonCode[]`. External LLMs receive only masked factor summaries and `ReasonCode[]` — never raw bank statements.
3. **No Server-Side Audio Storage**: Voice recordings uploaded to `POST /api/transcribe` are streamed in-memory to Groq Whisper (`multipart/form-data`) for transcription and immediately discarded; only the transcribed text (`user_query`) is stored on the case if submitted.
4. **Masked Audit & Officer Views**: `cases` exposes `maskedUserRef`, and `audit_log.actor_ref` is always masked. `audit_log` stores `input_hash` (SHA-256 digest) and concise `output_summary` rather than full PII payloads.

---

## 6. Retention & Purge Schedule

| Data Asset / Table | Retention Period | Storage Location | Purge / Lifecycle Mechanism |
| :--- | :--- | :--- | :--- |
| **Derived Cash-Flow Profiles** (`profiles`) | **90 days** (`expires_at`) — or **0 seconds** upon consent withdrawal | Neon Postgres (`profiles`) | Immediately deleted on `POST /api/consent/withdraw`; expired rows (`expires_at < now()`) excluded from queries and purged by scheduled cleanup. |
| **Consent Records** (`consents`) | **Active validity (`1..365` days, default 90) + 30 days post-withdrawal/expiry** | Neon Postgres (`consents`) | Kept 30 days after `withdrawn_at` or `valid_to` solely to prove lawful revocation/expiry to the borrower and auditors, then purged/anonymized. |
| **Audit Log** (`audit_log`) | **1 year (365 days), masked & append-only** | Neon Postgres (`audit_log`) | Protected against modification by DB trigger `audit_log_immutable` (`prevent_audit_log_mutation()`). Contains zero raw PII (`actor_ref` masked, `input_hash` only). Aged out after 365 days via partition/retention job. |
| **Idempotency Keys** (`idempotency_keys`) | **24 hours** | Neon Postgres (`idempotency_keys`) | Prevents duplicate offline-sync replays (F9); safely purged after 24 hours. |
| **Rate Limit Buckets** (`rate_limits`) | **Rolling 1-minute windows** | Neon Postgres (`rate_limits`) | Ephemeral counters; stale windows purged periodically. |
| **Offline Browser Drafts** | **Until synced (`SyncStatus: "sent"`) or cleared by user** | Client IndexedDB (`idb`) | Stored locally only while offline; cleared/marked synced once server acknowledges `Idempotency-Key`. |
