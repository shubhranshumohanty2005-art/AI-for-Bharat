# Hackathon Pitch Deck Outline — 10 Slides (`DECK_OUTLINE.md`)

> **CreditSetu Lite** · Code Relay 5.0 (IIT Bhubaneswar) · *AI for Bharat* Track (PS 3: FinTech & Financial Inclusion)

---

### Slide 1 — Problem & The "Last User"
- **Title**: *Invisible to Credit Bureaus, Excluded by Language*
- **The Last User**: First-time & thin-file earners across Odisha and Bharat — **street vegetable vendors (`veg-vendor`)**, **gig delivery riders (`gig-rider`)**, **SHG women (`shg-member`)**, **smallholder farmers (`small-farmer`)**, **domestic workers (`domestic-worker`)**, and **young rural earners**.
- **What They Lose Today**:
  1. **Silent Rejections**: `NO_RECORD` / `THIN_FILE` in credit bureaus leads to opaque rejections with zero actionable explanation.
  2. **Language & Literacy Barrier**: Credit portals and legal consent forms are English-first and form-heavy.
  3. **Predatory Fallback**: Turned away by formal banks, borrowers lose ₹1,000s/month to informal moneylenders at 36–120% APR.
- **One-Line Hook**: *CreditSetu Lite turns everyday UPI, kirana ledger, and bill streaks into a voice-first Odia/Hindi/English readiness plan—backed by human officers.*

---

### Slide 2 — End-to-End 7-Step User Journey (Including Assisted Mode)
- **Visual**: 7-step horizontal mobile flow + CSC Helper badge overlay:
  1. **Language & Assisted Mode**: Choose `ଓଡ଼ିଆ / हिन्दी / English`; optional CSC / SHG helper (`CSC-OD-104`) co-pilots (`POST /api/assist/start`).
  2. **Granular Consent**: Toggle `upi_summary`, `ledger`, `bill_payments` with plain-language purpose & expiry (`POST /api/consent`).
  3. **Voice Question**: Speak query in Odia/Hindi/English (`POST /api/transcribe`) with 1-tap text/chip fallback.
  4. **Alternative Cash-Flow Profile**: Connectors compute deterministic `0–100` readiness score & 5 factor bars (`POST /api/profile/build`).
  5. **Vernacular AI Explanation & Action Plan**: Plain-language reasons, 3 effort-tagged next steps, and scheme *"May be eligible"* matches (`POST /api/explain`).
  6. **Offline-Safe Referral Request**: Queue referral (`POST /api/referrals`) with IndexedDB + `Idempotency-Key`.
  7. **Human Officer Decision & Withdrawal Control**: Mandatory officer review (`/officer`) + one-tap consent withdrawal anytime (`POST /api/consent/withdraw`).

---

### Slide 3 — Six Pillars-to-Journey Map
- **Table Mapping Design Pillars to Exact Screens**:
  - **P1 Privacy & Consent**: Consent screen & Withdrawal button — AA-inspired scopes, PII tokenization (`<USER_1>`, `<ACCT_1>`), immediate profile deletion on revocation.
  - **P2 Inclusive Access**: Language picker, Voice Mic, Assisted Mode (`CSC-OD-104`) — 18px legible type, `48px+` touch targets, Odia/Hindi/English.
  - **P3 Low-Bandwidth & Offline**: System fonts + inline SVGs (`~150 KB` JS+CSS budget), IndexedDB offline queue (`SyncStatus`), `Idempotency-Key` replay.
  - **P4 Interoperability**: Pluggable adapter contracts (`UpiAccountAggregatorConnector`, `CreditBureauConnector`, `SchemeEligibilityConnector`, `LenderReferralConnector`).
  - **P5 Auditability & Human Oversight**: `/officer` SLA queue (mandatory written reason `≥15` chars) + `/officer/audit` (`GET /api/admin/audit`, append-only DB-trigger protected `audit_log`).
  - **P6 Scale & Operations**: `RATE_LIMIT_PER_MIN=30`, `AI_DAILY_CALL_CAP=2000`, `GET /api/health` circuit breaker, \$0 free-tier pilot → ₹0.20–₹0.70/user at district scale.

---

### Slide 4 — Top 3 Failure Drills (Built for Reality, Not Happy Paths)
1. **F1 & F2 — Upstream AI Outage / Daily Cap**: Groq Llama fails/times out (`AI_TIMEOUT_MS=8000`) → circuit breaker fails over to **NVIDIA NIM** → dual failure or cap (`2000/day`) fails over to **Deterministic Odia/Hindi/English Templates**. *Zero downtime.*
2. **F4 & F5 — Guardrail / PII Leak / Insufficient Data**: Prompt injection & raw Aadhaar/PAN/OTP tokenized before LLM; `"guaranteed"` / `"100% approval"` blocked by EN/HI/OR regex guardrails; `< 3` months or contradictory data (`inconsistent-data`) suppresses numeric score (`score: null`) and escalates to human officer.
3. **F9 — Offline Drop & Duplicate Replay**: Rural 3G drops mid-submit → IndexedDB (`creditsetu-offline-v1`) queues request (`saved-offline`) → auto-flushes with `Idempotency-Key` UUID so Postgres replays once without duplicate referrals.

---

### Slide 5 — System Architecture & Technical Feasibility
- **Diagram**: Architecture flow (`Next.js 15 App Router PWA` → `Zod API Layer + Idempotency & Rate Limit` → `Deterministic Scoring Engine + 4 Mock Connectors` → `PII Tokenizer + AI Router (Groq -> NVIDIA -> Templates) + Guardrails` → `Neon Postgres (Drizzle + Triggered audit_log)`).
- **Why It's Feasible Today**:
  - Zero-hallucination boundary: LLMs **never** compute scores; they only translate `ReasonCode[]` at `temperature = 0.2`.
  - Runs on Vercel Hobby + Neon Free + Groq + NVIDIA NIM + Firebase Auth for **\$0 / 1,000 users** in pilot.

---

### Slide 6 — Live Demo Screens Showcase
- **3 Side-by-Side Screenshots / Live Views**:
  1. **Borrower Mobile View (Odia + Assisted Mode)**: Score band gauge, 5 sub-score bars, 3 effort-tagged next steps, Sync Status pill.
  2. **Multi-Tier AI & Guardrail View**: Model tier badge (`groq` → `nvidia` → `template`), prominent synthetic/non-CIC disclaimer.
  3. **Officer SLA Queue (`/officer`)**: Filterable priority queue (`needs_human`, `sla_overdue`), mandatory written-reason approval panel.

---

### Slide 7 — Account Aggregator-Inspired Consent & Privacy Flow
- **Visual**: `POST /api/consent` artefact (`purpose`, `scopes[]`, `dataTypes[]`, `fiTypes[]`, `validFrom..validTo`) → **Honest Degradation** if partial scopes shared → **One-Tap Withdrawal Cascade (`POST /api/consent/withdraw`)**:
  - Consent marked `WITHDRAWN` → Derived `profiles` rows **deleted immediately** → Open `cases` & `referrals` closed → `CONSENT_WITHDRAWN` written to `audit_log` → Future reads fail-closed (`403/409`).
- **Retention**: Profiles `90 days`, Consent `withdrawal + 30 days`, Masked Audit Log `1 year`.

---

### Slide 8 — Human Oversight & Immutable Auditability
- **Mandatory Human Gate**:
  - Auto-escalation when `confidence < 0.70`, `needs_human === true`, or `dataSufficient === false`.
  - **100% of referrals** enter `NEEDS_OFFICER` with `OFFICER_SLA_HOURS=24`.
  - Officer decision (`APPROVED` | `REJECTED` | `INFO_REQUESTED`) requires a written reason (`15..1000` chars).
- **Tamper-Evident Audit (`/officer/audit`)**: PostgreSQL `BEFORE UPDATE OR DELETE` trigger (`prevent_audit_log_mutation()`) enforces append-only logging with masked `actorRef` and SHA-256 `inputHash`.

---

### Slide 9 — District Scale Plan (Khordha / Cuttack, Odisha)
- **Demand Sizing**: 500 borrowers/day baseline → 1,500/day peak (`3x` harvest/festival cycle), `≤ 90` RPM, protected by `RATE_LIMIT_PER_MIN=30` & `AI_DAILY_CALL_CAP=2000`.
- **Unit Economics**: **\$0 / 1,000 users** on free tiers; **~\$2.40 / 1,000 users (~₹0.20/borrower)** on paid infra at 25,000 users/month.
- **3-Phase CSC Rollout**:
  - **Phase 1 (3 CSCs)**: 300–500 borrowers, ≥ 85% completion, < 5% Odia STT error.
  - **Phase 2 (20 CSCs)**: 3,000–5,000/mo, 2 partner MFIs, ≤ 24h SLA.
  - **Phase 3 (District-Wide)**: 150+ CSCs, real RBI AA Sahamati sandbox/prod swap.

---

### Slide 10 — Roadmap & Partner Ask
- **Current Build (`v0.1.0`)**: Complete end-to-end synthetic MVP with 8 borrower personas, 10 failure drills, EN/HI/OR voice+UI, offline queue, officer SLA console, and masked audit log.
- **Next 90 Days**:
  1. Integrate RBI-licensed Account Aggregator (Sahamati sandbox FIPs) via existing `UpiAccountAggregatorConnector` interface.
  2. Integrate Bhashini / AI4Bharat Odia ASR alongside Groq Whisper for hyper-local coastal & western Odisha dialects.
  3. Pilot across 3 Khordha CSCs with a regional MFI / Odisha Gramya Bank partner.
- **Ask**: Pilot sandbox access with 1 Odisha MFI/RRB partner and 3 CSC VLE centres to validate 500 thin-file borrowers in 30 days.
