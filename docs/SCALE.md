# Scale, Cost Model & Odisha Rollout Plan (`SCALE.md`)

---

## 1. One-District Baseline & Traffic Assumptions

To ground capacity planning in real rural/semi-urban Indian credit demand, CreditSetu Lite is sized for **one pilot district in Odisha — Khordha District** (including Bhubaneswar peri-urban pockets, Jatni, Khordha block, Balugaon, and Tangi; ~2.5M population, ~450+ Common Service Centres / Mo Seba Kendras, and active SHG / Mission Shakti / street-vendor cohorts).

| Parameter | Baseline (Normal Day) | Peak Window (Harvest / Festival / PM-SVANidhi Drive) | Basis / Assumption |
| :--- | :--- | :--- | :--- |
| **Active Borrowers / Day** | **500 users/day** | **1,500 users/day** (`3.0x` peak-day multiplier) | ~25 borrowers/day across 20 active CSC/SHG touchpoints on normal days; `3x` surge during Kharif/Rabi crop-cycle credit camps and Diwali/Raja festival inventory cycles. |
| **AI Calls / User Journey** | **2.5 calls/user** | **2.5 calls/user** | 1 voice transcription (`POST /api/transcribe`) + 1 explanation (`POST /api/explain`) + occasional 0.5 follow-up / regeneration. |
| **Total AI Calls / Day** | **1,250 calls/day** | **3,750 raw** → **≤ 1,800 upstream calls/day** after caching | Within `AI_DAILY_CALL_CAP=2000`; deterministic template fallback handles any overflow cleanly. |
| **Officer Reviews / Day** | **150 referrals/day** (~30% referral rate) | **450 referrals/day** | Supported by 10–15 district MFI / BC / bank credit officers (`OFFICER_SLA_HOURS=24`). |
| **Peak Requests / Min (RPM)** | **18–25 req/min** | **75–90 req/min** | 10-hour daytime service window (9 AM–7 PM IST) with burst factor `3x` during afternoon CSC rush hours (11 AM–2 PM). |
| **Per-User / Per-IP Cap** | `RATE_LIMIT_PER_MIN=30` | `RATE_LIMIT_PER_MIN=30` | Prevents single-device spam or accidental retry storms from exhausting shared district quota. |
| **Payload Budget / Journey** | **~150 KB** initial route JS+CSS; **< 60 KB** total API JSON | **< 210 KB** total over 3G/2G | System fonts + inline SVG icons ([`DECISIONS.md`](./DECISIONS.md) D6) + compact JSON responses ensure < 3s load on 3G feature-smartphones. |

---

## 2. Free-Tier Capacity & Cost per 1,000 Users

### 2.1 Hackathon / Pilot Free-Tier Stack (Cost per 1,000 Users = \$0.00)

| Component | Provider & Free Tier Allowance | Usage per 1,000 Users | Headroom & Bottleneck Assessment |
| :--- | :--- | :--- | :--- |
| **App Hosting & Edge/Serverless** | **Vercel Hobby** (100 GB bandwidth/mo, 100k+ serverless invocations) | ~150 MB static/SSR transfer + ~10,000 API invocations | **Ample headroom** (< 10% of monthly quota per 1,000 users). |
| **Database** | **Neon Postgres Free** (0.5 GB storage, 191.9 compute-hours/mo) | ~3–5 MB rows (profiles, cases, masked audit_log) + ~15 compute-hours | **Ample headroom**; 90-day profile expiry keeps DB compact. |
| **Primary LLM + Voice STT** | **Groq Free Tier** (Llama 3.x + Whisper large-v3, rate-limited RPM/RPD) | ~1,000 STT clips (10–20s each) + ~1,000 explanation prompts | **Primary bottleneck under concurrent spikes** — mitigated via 3-tier fallback + `AI_DAILY_CALL_CAP=2000`. |
| **Fallback LLM** | **NVIDIA NIM Free API Credits** (Nemotron / Llama instruct, ~1,000–5,000 trial credits) | Triggered only on Groq 429/5xx/timeout (~5–15% of calls) | Serves as warm circuit-breaker backup; deterministic templates guarantee 100% continuity at \$0. |
| **Authentication** | **Firebase Auth (Spark)** (10,000 Phone/OTP or unlimited Email/Google MAUs) | 1,000 MAUs | Fits within Spark free tier for pilot; Phone OTP beyond 10k/mo switches to Blaze pay-as-you-go. |

**Total Infrastructure Cost per 1,000 Users on Free Tiers**: **\$0.00** (sufficient for Phase 1 pilot of 3 CSC centres and initial hackathon evaluation).

### 2.2 Projected Paid-Tier Unit Economics (District-Wide Scale: 15,000–30,000 Users/Month)

When scaling across a full district (~25,000 active borrowers/month, ~37,500–50,000 journeys/month with caching):

| Line Item | Paid Tier Plan / Pricing Assumption | Monthly Cost (25,000 Users) | Cost per 1,000 Users |
| :--- | :--- | :--- | :--- |
| **Vercel Pro** | \$20/mo base + negligible overage (~15 GB bandwidth) | \$20.00 | \$0.80 |
| **Neon Launch** | \$19/mo (10 GB storage, 300 compute-hours) | \$19.00 | \$0.76 |
| **Groq Developer (Pay-as-you-go)** | Llama 3.1 8B/70B (~1,200 tokens/call) + Whisper (~15s audio/user) | ~\$18.50 | \$0.74 |
| **NVIDIA NIM Fallback** | ~5% spillover traffic (~1,250 calls/mo) | ~\$2.50 | \$0.10 |
| **Firebase Auth (Blaze SMS OTP)** | First 10k Phone OTPs free + ~15k India SMS @ ~\$0.01/OTP (or CSC session auth) | ~\$150.00 (OTP) / \$0 (email/CSC token) | \$6.00 (OTP) / \$0.00 |
| **Total (with CSC/App Auth)** | | **~\$60.00 / mo** | **~\$2.40 / 1,000 users (~₹200)** |
| **Total (with 100% SMS OTP)** | | **~\$210.00 / mo** | **~\$8.40 / 1,000 users (~₹700)** |

> **Unit Economics Takeaway**: Even with paid serverless hosting, Postgres, and dual-provider AI, platform infrastructure cost is **₹0.20–₹0.70 per borrower journey**, making it financially viable for partner MFIs, Regional Rural Banks (Odisha Gramya Bank), and CSC VLE commissions.

---

## 3. Rate Limiting, Daily AI Cap & Caching Strategy

### 3.1 Abuse & Quota Protection

1. **Per-User / Per-IP Rate Limit (`RATE_LIMIT_PER_MIN=30`)**:
   - Enforced in PostgreSQL (`rate_limits` table) and in-memory demo fallback across mutating & AI-facing routes (`/api/consent`, `/api/transcribe`, `/api/explain`, `/api/referrals`).
   - Exceeding 30 requests/minute returns `429 RATE_LIMITED` and logs a `RATE_LIMITED` audit event.
2. **Daily AI Call Cap (`AI_DAILY_CALL_CAP=2000`)**:
   - Server tracks cumulative upstream LLM + STT calls per UTC/IST day.
   - Once `dailyCallsUsed >= 2000` (visible in `GET /api/health`), the AI router stops calling external APIs, logs `DAILY_AI_CAP_REACHED`, and seamlessly serves **Tier 3 Deterministic Templates** (`tier: "template"`) in English, Hindi, and Odia so zero borrowers are ever turned away.
3. **Timeout & Circuit Breaker (`AI_TIMEOUT_MS=8000`)**:
   - Each upstream provider has an 8-second hard timeout (`AI_TIMEOUT_MS=8000`). Consecutive failures trip the circuit breaker directly to NVIDIA NIM or Template mode without blocking the borrower's UI.

### 3.2 Caching & Bandwidth Optimization Strategy

- **Template & Reason-Code Cache**: Standard `ReasonCode` explanations and scheme eligibility criteria are cached statically in `en` / `hi` / `or`. Identical `(band, reasonCodes[], lang)` combinations without custom voice queries can return cached/template explanations immediately at **0 ms LLM latency** and **\$0 token cost**.
- **Case & Profile Persistence**: Once `POST /api/profile/build` and `POST /api/explain` complete, results are stored in `profiles` and `cases.explanation` (`jsonb`) and mirrored in client IndexedDB (`idb`) so page reloads or back-navigation never re-trigger connector or LLM calls.
- **Idempotency Replay (`idempotency_keys`)**: Offline-queued submissions replay with their original `Idempotency-Key` UUID, preventing duplicate AI calls or duplicate referrals on flaky rural 2G/3G reconnects.

---

## 4. Three-Phase Odisha CSC Centre Rollout Plan

In Odisha, **Common Service Centres (CSCs / Mo Seba Kendras)** and **Mission Shakti SHG facilitators** are trusted local bridges for rural households. CreditSetu Lite's **Assisted Mode** (`/api/assist/start` with `helperId` e.g. `CSC-OD-104`) is built specifically for this channel.

| Phase | Scope & Footprint | Target Cohort & Volume | Operational Actions | Concrete Success Metrics (Exit Criteria) |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1: Controlled Pilot** *(Weeks 1–4)* | **3 CSC Centres** in Khordha block (1 peri-urban, 2 rural gram panchayat centres) | **300–500 borrowers** (street vendors, SHG women, dairy/paddy farmers) | Onboard 3 Village Level Entrepreneurs (VLEs) with `CSC-OD-*` helper badges; shadow-mode scoring alongside 2 partner MFI loan officers; tune Odia voice prompts & template phrasing. | • **≥ 85%** journey completion rate (consent → explanation)<br>• **< 5%** Odia STT misunderstanding rate after user confirmation<br>• **100%** officer decisions logged with ≥15-char reason within 24h SLA<br>• **0** unmasked PII leaks in audit/AI logs |
| **Phase 2: Block & Cluster Expansion** *(Months 2–3)* | **20 CSC Centres** across Khordha & Cuttack districts + 5 SHG federation desks | **3,000–5,000 borrowers/month** (~150–250/day) | Enable live Neon + Vercel Pro; connect 2 regional MFI / NBFC-MFI pilot partners via sandbox referral webhook; train 10 credit officers on `/officer` queue SLA triage. | • **≥ 70%** reduction in "blank rejection" confusion (measured via 1-tap feedback)<br>• **≤ 24h** median officer SLA turnaround on `NEEDS_OFFICER` cases<br>• **≥ 40%** thin-file borrowers completing ≥1 action-plan step within 30 days<br>• **< 1%** failed offline-sync submissions |
| **Phase 3: District-Wide Production** *(Months 4–6)* | **District-wide** (~150+ active CSCs across Khordha + Cuttack) | **15,000–25,000 borrowers/month** (500–1,500/day peak) | Replace synthetic connectors with RBI-licensed AA FIP integrations (Sahamati sandbox → prod); formalize grievance & consent-audit export for district Lead Bank (SLBC Odisha). | • **≥ 99.5%** service availability (including template fallback during upstream AI outages)<br>• **≤ \$3.00 / 1,000 users** infra cost (excluding optional SMS OTP)<br>• **≥ 25%** eligible thin-file referrals converted to formal micro-credit/PM-SVANidhi/KCC accounts |
