# 3-Minute Live Walkthrough Script (`DEMO_SCRIPT.md`)

> **Total Runtime**: **2 min 50 sec** (strictly `≤ 3:00`).  
> **Setup Before Recording / Live Pitch**:
> - Start app against Firebase Emulators (`npm run emulators:start` + `npm run seed:test`) or the deployed Vercel production URL.
> - Open two browser tabs side-by-side (or mobile viewport `390x844` + desktop viewport):
>   - **Tab 1 (Borrower / CSC Helper)**: `/login`
>   - **Tab 2 (Officer / Admin Console)**: `/officer/login` (signed in with a provisioned `officer` or `admin` account via `npm run create-staff`, or `test-officer@example.test` on local emulator)

---

## Timestamped Walkthrough

### `0:00 – 0:25` · Hook, Last User & Language Selection *(25s)*
- **Screen**: Landing / Language & Persona Picker (`/`).
- **Action**:
  1. Point out the prominent synthetic-data banner (*"Illustrative Cash-Flow Readiness & Credit Explainer — Synthetic Data Only"*).
  2. Switch UI language to **ଓଡ଼ିଆ (Odia)** (`lang: "or"`) — or **हिन्दी (Hindi)** (`lang: "hi"`) — showing instant vernacular labels, 18px legible type, and `48px+` touch targets.
  3. Toggle **Assisted Mode ON** (`POST /api/assist/start`), selecting CSC Helper `CSC-OD-104` (Khordha Mo Seba Kendra) and confirming borrower consent.
  4. Select persona **`veg-vendor` — Lakshmi Devi (Street Vegetable Vendor, Cuttack, Odisha)** (`NO_RECORD` / `THIN_FILE` bureau scenario).
- **Narration**: *"Meet Lakshmi Devi, a street vegetable vendor in Odisha. Formal credit bureaus have zero record on her, so banks reject her silently. With CreditSetu Lite in Odia—and optional CSC Assisted Mode—she stays in control."*

---

### `0:25 – 0:55` · AA-Inspired Granular Consent & Voice Query *(30s)*
- **Screen**: Consent & Voice Capture (`/journey`).
- **Action**:
  1. Show the 3 granular Account Aggregator-inspired toggles (`upi_summary`, `ledger`, `bill_payments`) with explicit `purpose` and `validDays: 90`. Keep all 3 enabled and tap **Grant Consent** (`POST /api/consent`).
  2. Tap the large **Microphone** button and speak in Odia (or Hindi): *"ମୋର ପରିବା ଦୋକାନ ପାଇଁ ୧୫,୦୦୦ ଟଙ୍କା ଋଣ ଦରକାର, ମୋର ସ୍କୋର କାହିଁକି କମ୍?"* (*"I need ₹15,000 for my vegetable shop; why is my score low?"*).
  3. Show Groq Whisper transcription (`POST /api/transcribe`) or click the vernacular quick-tap fallback chip if mic is blocked (F7 resilience).
- **Narration**: *"Before touching any data, Lakshmi sees plain-language Odia consent toggles—and can revoke everything in one tap. She asks her question by voice, transcribed via Groq Whisper with a zero-friction text fallback."*

---

### `0:55 – 1:30` · Deterministic Cash-Flow Scoring & Multi-Tier AI Fallback (Failure Drill F1/F2) *(35s)*
- **Screen**: Cash-Flow Profile & AI Explanation (`/journey`).
- **Action**:
  1. Tap **Build Profile** (`POST /api/profile/build`): highlight the deterministic `0–100` readiness score, `ScoreBand` (`BUILDING`), 5 weighted factor bars (`income_stability`, `inflow_outflow_ratio`, `savings_regularity`, `bill_consistency`, `txn_diversity`), and illustrative *"May be eligible"* scheme cards (e.g., PM-SVANidhi).
  2. Trigger **Failure Drill F1 / F2**: append `?simulate=groq_fail` (or select **AI Fallback Simulation Mode** in Settings) and call **Explain in Odia** (`POST /api/explain`).
  3. Show the **Model Tier badge** switch seamlessly from Groq → **NVIDIA NIM** (`tier: "nvidia"`), and optionally click **Simulate Both AI Down** (`?simulate=both_fail`) to show **Tier 3 Deterministic Template** (`tier: "template"`) still delivering empathetic Odia reasons, 3 concrete next steps, and the mandatory disclaimer.
- **Narration**: *"Scoring is 100% deterministic—never hallucinated by an LLM—and all PII is tokenized (`<USER_1>`, `<ACCT_1>`) before leaving our server. Watch what happens when Groq goes down: our circuit breaker fails over to NVIDIA NIM, and even if both APIs fail, deterministic Odia templates keep Lakshmi served."*

---

### `1:30 – 2:00` · Offline Referral Queue & Idempotent Sync (Failure Drill F9) *(30s)*
- **Screen**: Referral Submission (`/journey`) with Network Status Pill.
- **Action**:
  1. Toggle browser **Offline** in DevTools (or Offline Simulation toggle).
  2. Tap **Request Officer Referral** (`POST /api/referrals`). Show the **Sync Status Pill** turn **`Saved offline`** (stored in IndexedDB `creditsetu-offline-v1` with an `Idempotency-Key` UUID).
  3. Restore **Online**: watch the pill transition **`Sending` → `Sent`**, creating the referral in `NEEDS_OFFICER` status with zero duplicates.
- **Narration**: *"In rural Odisha, 3G drops mid-submit. Our IndexedDB queue holds Lakshmi's referral safely offline and replays it once connected using an idempotency key—so she never gets double-submitted."*

---

### `2:00 – 2:50` · Human Officer Approval & Immutable Audit Trail *(50s)*
- **Screen**: Officer Console (`/officer`) → Admin Audit Log (`/admin/audit`).
- **Action**:
  1. Switch to **Tab 2 (`/officer`)**. Show Lakshmi's case in the priority queue (`NEEDS_OFFICER`, `slaDueAt` countdown, masked user ref, deterministic sub-scores, and AI tier badge).
  2. Enter a mandatory written officer reason (`≥ 15` chars): *"Verified 8 months steady UPI inflows and 13/18 utility bills; eligible for PM-SVANidhi ₹15,000 working-capital tranche."*
  3. Click **Approve** (`POST /api/officer/decision` → `APPROVED`).
  4. Switch to **`/officer/audit`** (`GET /api/admin/audit` as provisioned `admin` user): show the chronological append-only trail (`ASSIST_STARTED` → `CONSENT_GIVEN` → `CONNECTOR_CALL` → `PROFILE_BUILT` → `AI_EXPLANATION` → `REFERRAL_CREATED` → `OFFICER_APPROVED`) with masked `actorRef` and zero raw PII.
- **Narration**: *"AI never approves or rejects credit. Every referral lands in a human officer's SLA queue. Here, the officer approves with a mandatory written reason, and the entire journey is sealed in an append-only, PII-masked Postgres audit log. That is CreditSetu Lite."*

---

## Backup Cue (If Mic / Live API Is Unavailable on Stage)
- Use the built-in Odia/Hindi quick-phrase chip (`provider: "fallback"`) + `?simulate=both_fail` to complete the flow with deterministic templates when upstream AI providers are unreachable.
