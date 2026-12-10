# Agent Card — CreditSetu Lite (`AGENT_CARD.md`)

> **One-Page Model & System Card** for CreditSetu Lite (*Illustrative Cash-Flow Readiness & Credit Explainer — Synthetic Data Only*).

---

## 1. Identity & Purpose

| Attribute | Specification |
| :--- | :--- |
| **Agent Name** | **CreditSetu Lite Explainer & Cash-Flow Readiness Assistant** |
| **Version / Track** | `v0.1.0` — Code Relay 5.0 (IIT Bhubaneswar), *AI for Bharat* (PS 3: FinTech & Financial Inclusion) |
| **Core Purpose** | Translate deterministic alternative cash-flow readiness profiles (UPI summaries, merchant ledgers, utility bill streaks) into empathetic, actionable, vernacular explanations (**Odia / Hindi / English**) and route thin-file / low-confidence cases to human credit officers with full auditability. |
| **Target Users** | • **Primary Borrowers**: First-time & thin-file borrowers across Odisha/India — gig delivery riders, street vegetable vendors, Self-Help Group (SHG) women, smallholder farmers, domestic workers, micro-tailors, and working students.<br>• **CSC / SHG Helpers**: Village Level Entrepreneurs (VLEs) assisting borrowers via **Assisted Mode** (`helperId`).<br>• **Credit Officers & Admins**: MFI / Bank / BC reviewers using `/officer`, `/officer/cases/[id]`, and compliance auditors using `/officer/audit` (`GET /api/admin/audit`). |

---

## 2. Models & Multi-Tier Fallback Stack

Scoring (`0–100`, `EARLY | BUILDING | READY | STRONG`, `ReasonCode[]`) is **100% deterministic** (`lib/scoring/engine.ts`). LLMs are strictly restricted to vernacular explanation and action-step phrasing (`temperature = 0.2`, validated against `AiExplanationSchema`).

| Tier / Role | Provider & Model | Purpose | Timeout / Fallback Trigger |
| :--- | :--- | :--- | :--- |
| **Voice STT** | **Groq Whisper** (`whisper-large-v3-turbo`) | Transcribes Odia (`or`), Hindi (`hi`), and English (`en`) voice queries via `POST /api/transcribe`. | Falls back to typed `textFallback` + vernacular quick-chips on mic denial or `503 STT_UNAVAILABLE`. |
| **Tier 1 LLM** | **Groq** (`llama-3.1-8b-instant` / `llama-3.3-70b-versatile`) | Primary structured JSON explanation + next-step generator (`tier: "groq"`). | Trips on HTTP 429/5xx, `AI_TIMEOUT_MS` (`8000` ms), `SIMULATE_GROQ_FAIL=true`, or invalid JSON. |
| **Tier 2 LLM** | **NVIDIA NIM** (`nvidia/llama-3.1-nemotron-70b-instruct`) | Warm circuit-breaker fallback LLM (`tier: "nvidia"`). | Trips on error, timeout, `SIMULATE_NVIDIA_FAIL=true`, or guardrail block. |
| **Tier 3 Fallback** | **Deterministic Template Engine** (`lib/ai/templates.ts`) | Zero-cost, zero-hallucination localized explanations & action plans for all 10 `ReasonCode` values in `en`, `hi`, `or` (`tier: "template"`). | Always available; guarantees 100% uptime even during dual outages or when `AI_DAILY_CALL_CAP` (`2000`) is hit. |

---

## 3. Tools, Connectors & Data Sources

All external integrations are implemented behind clean interfaces (`lib/connectors/types.ts`) using **synthetic fixtures only** (`synthetic: true`, `data/personas.ts`):

1. **`UpiAccountAggregatorConnector` (`upi-account-aggregator`)**: Creates AA-inspired consent artefacts (`ConsentArtefact`) and retrieves monthly UPI inflow/outflow summaries, merchant ledger series, and bill payment streaks.
2. **`CreditBureauConnector` (`credit-bureau-mock`)**: Simulates thin-file / bureau lookups (`NO_RECORD`, `THIN_FILE`, `LOW_SCORE`, `FAIR_FILE`, enquiry/utilisation flags).
3. **`SchemeEligibilityConnector` (`scheme-eligibility-rules`)**: Matches borrower profiles against illustrative public welfare & micro-credit schemes (PM SVANidhi, MUDRA Shishu/Kishore, SHG Bank-Linkage) labeled *"May be eligible"*.
4. **`LenderReferralConnector` (`lender-referral-mock`)**: Submits human-approved referrals to synthetic partner MFI/bank queues (`POST /api/referrals` → `OFFICER_APPROVED`).

**Synthetic Personas (`data/personas.ts`)**: `gig-rider` (Ramesh Nayak), `veg-vendor` (Lakshmi Devi), `shg-member` (Sunita Swain), `college-student` (Arjun Verma), `small-farmer` (Harish Chandra Patel), `tailor-shopkeeper` (Imran Ansari), `domestic-worker` (Kavita Behera), and `inconsistent-data` (F5 failure drill).

---

## 4. Human-Oversight Points & Escalation Rules

CreditSetu Lite **never** autonomously approves or rejects credit. Mandatory human-in-the-loop checkpoints:

| Trigger Condition | Automated System Action | Human Officer Requirement |
| :--- | :--- | :--- |
| **`confidence < 0.70`** (`AI_CONFIDENCE_THRESHOLD`) | Sets `needsHuman: true`, transitions case to `NEEDS_OFFICER`, logs `LOW_CONFIDENCE_ESCALATION`. | Officer reviews profile, AI explanation, and sub-scores in `/officer` before any action. |
| **`needs_human === true`** | Flags case in officer queue (`?filter=needs_human`) with `escalationReason`. | Officer must manually adjudicate. |
| **Insufficient / Contradictory Data** (`dataSufficient: false`) | Suppresses numeric score (`score: null`, `band: null`), emits `ReasonCode.INSUFFICIENT_DATA`, escalates to `NEEDS_OFFICER`. | Officer either requests additional info (`INFO_REQUESTED`) or rejects with guidance. |
| **Every Lender Referral** (`POST /api/referrals`) | Places referral into `NEEDS_OFFICER` state with `slaDueAt` (`OFFICER_SLA_HOURS=24`). | Officer must submit `APPROVED`, `REJECTED`, or `INFO_REQUESTED` with a mandatory written reason (`15..1000` chars) via `POST /api/officer/decision`. |

---

## 5. Safety Guardrails, Privacy & Operational Limits

- **PII Tokenization (`lib/ai/pii.ts`)**: Phone numbers (`<PHONE_1>`), Aadhaar/PAN/OTP (`<ID_1>`), UPI/bank/card numbers (`<ACCT_1>`), and names (`<USER_1>`) are masked before any LLM call; raw secrets are never unmasked.
- **Prompt Injection Defense**: `sanitizePromptInput()` strips override phrases and isolates borrower text inside `<user_data>...</user_data>`.
- **Output Guardrails (`lib/ai/guardrails.ts`)**: Enforces `AiExplanationSchema` (Zod) and blocks prohibited phrases in `en` / `hi` / `or` (e.g., *"guaranteed"*, *"100% approval"*, *"your CIBIL score is"*, interest-rate promises, OTP/Aadhaar requests).
- **Explicit Non-Goals & Limits**:
  - **Not a CIBIL / CIC score** and **not a binding loan sanction** — every output includes a prominent localized disclaimer.
  - **Synthetic data only** — no real Aadhaar, PAN, bank account, or live AA FIU credentials are processed.
  - **Operational Caps**: `RATE_LIMIT_PER_MIN=30` per user/IP, `AI_DAILY_CALL_CAP=2000` upstream calls/day, `AI_TIMEOUT_MS=8000` per provider call.
- **Failure Behaviour Summary**: AI outage → Groq → NVIDIA NIM → Deterministic Templates; network outage → IndexedDB queue (`creditsetu-offline-v1`) + `Idempotency-Key` replay; consent withdrawal → immediate profile deletion and fail-closed `403/409 CONSENT_WITHDRAWN`.
