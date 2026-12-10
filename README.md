# CreditSetu Lite

> **Illustrative Cash-Flow Readiness & Credit Explainer (Synthetic Data Only)**  
> Built for **Code Relay 5.0 (IIT Bhubaneswar)** — *AI for Bharat* Track (Problem Statement 3: FinTech & Financial Inclusion).

CreditSetu Lite is a voice-first, multilingual (**Odia / Hindi / English**) Credit Readiness Builder & Explainer for first-time and thin-file borrowers. It pairs deterministic alternative cash-flow scoring with Account Aggregator-inspired granular consent, strict PII tokenization, a 3-tier AI circuit breaker (**Groq Llama -> NVIDIA NIM -> Deterministic Templates**), offline-first IndexedDB queuing, and mandatory human credit-officer oversight on every referral.

---

## 1. Problem Statement & The "Last User"

### Who Is the Last User?
Across Odisha and rural/peri-urban India, millions of productive earners lack formal credit bureau histories (`NO_RECORD` or `THIN_FILE`):
- **First-time borrowers & young villagers** entering the workforce or starting a micro-shop
- **Gig delivery riders** (`gig-rider`) earning weekly platform payouts over UPI
- **Street vegetable & food vendors** (`veg-vendor`) transacting via QR codes and handwritten notebooks
- **Self-Help Group (SHG) women** (`shg-member`) managing group savings and small food/craft enterprises
- **Smallholder seasonal farmers** (`small-farmer`) with harvest-linked cash flows
- **Domestic workers** (`domestic-worker`) receiving steady monthly household salaries

### What They Lose Today
1. **Silent Rejections**: Formal lenders reject thin-file applicants without explaining *why* or *what to fix next*.
2. **Language & Digital Exclusion**: Financial portals, consent forms, and bureau reports assume English literacy, fast 4G connections, and desktop forms.
3. **Predatory Credit Trap**: Denied formal working capital (₹10,000–₹50,000), borrowers turn to informal moneylenders at 36%–120% annual interest—or pay middlemen who misuse Aadhaar/OTP credentials.

---

## 2. Core 7-Step Borrower Journey & Assisted Mode

CreditSetu Lite supports both **Self-Service Mode** and **Assisted Mode** (where a Common Service Centre / Mo Seba Kendra VLE or SHG helper with a verified `helperId`, e.g., `CSC-OD-104`, co-navigates after explicit borrower confirmation via `POST /api/assist/start`):

1. **Choose Language & Mode (`/`)**: Pick **ଓଡ଼ିଆ (Odia)**, **हिन्दी (Hindi)**, or **English** (`lang: "or" | "hi" | "en"`), sign in (Firebase OTP or `DEMO_MODE=true`), select a synthetic persona, and optionally enable **Assisted Mode** (`helperId`, `centreCode`, `userConsentConfirmed: true`).
2. **Grant Granular Consent (`POST /api/consent`)**: Toggle individual Account Aggregator-inspired data scopes (`upi_summary`, `ledger`, `bill_payments`, `assisted_help`), inspect plain-language `purpose` and validity (`validDays`, default 90), and grant consent.
3. **Ask by Voice or Text (`POST /api/transcribe`)**: Tap the 48px+ microphone to ask a question in Odia, Hindi, or English (transcribed via Groq Whisper `whisper-large-v3-turbo`), or use the instant `textFallback` input and sample chips when offline/mic-blocked.
4. **Build Cash-Flow Profile (`POST /api/profile/build`)**: Four mock adapters run deterministically with retry logic to compute a `0–100` Cash-Flow Readiness score, `ScoreBand` (`EARLY | BUILDING | READY | STRONG`), 5 weighted factor sub-scores, `ReasonCode[]`, and *"May be eligible"* scheme matches. Insufficient/contradictory data returns `score: null` and `ReasonCode.INSUFFICIENT_DATA` rather than guessing.
5. **Receive Vernacular Explanation & Action Plan (`POST /api/explain`)**: PII is tokenized (`<USER_1>`, `<ACCT_1>`, `<PHONE_1>`, `<ID_1>`) before any LLM call. The AI router generates a plain-language explanation, reason breakdown, 3 effort-tagged `next_steps` (`low | medium | high`), and mandatory non-CIBIL disclaimer via Groq -> NVIDIA NIM -> Deterministic Templates.
6. **Submit Offline-Safe Officer Referral (`POST /api/referrals`)**: Request a referral to a synthetic lender desk (`NEEDS_OFFICER` with `OFFICER_SLA_HOURS=24`). If offline, the request is queued in IndexedDB (`creditsetu-offline-v1`) and replayed automatically with its `Idempotency-Key` UUID when connectivity returns.
7. **Human Officer Decision & One-Tap Withdrawal (`/officer`, `/officer/cases/[id]`, `POST /api/consent/withdraw`)**: A credit officer reviews the masked case and records `APPROVED`, `REJECTED`, or `INFO_REQUESTED` with a mandatory written reason (`15..1000` chars). At any point before/during review, the borrower can tap **Withdraw Consent** to immediately delete derived profiles and close open cases/referrals.

---

## 3. Six Pillars-to-Journey Map

| Pillar | Where It Applies (Exact Screen / Route) | What Happens if Omitted (Why Solution Fails) |
| :--- | :--- | :--- |
| **P1. Privacy & Consent** | Borrower Consent (`POST /api/consent`), One-Tap Withdraw (`POST /api/consent/withdraw`), PII Masker (`lib/ai/pii.ts`) | Raw Aadhaar, PAN, UPI IDs, and phone numbers would leak into third-party LLM logs; borrowers could not revoke data sharing or see honest degradation. |
| **P2. Inclusive Access** | Language Picker (`en`/`hi`/`or`) & Persona Entry (`/`), Voice Capture (`POST /api/transcribe`), **Assisted Mode** (`POST /api/assist/start`) | Rural/semi-literate borrowers who speak Odia/Hindi or rely on a CSC Sakhi / VLE helper would abandon an English-only, keyboard-first web form. |
| **P3. Low-Bandwidth & Offline** | App Shell (`app/layout.tsx`, `app/globals.css`), IndexedDB Queue (`lib/offline/queue.ts`), `Idempotency-Key` Replay | Heavy webfonts or unqueued HTTP failures on 2G/3G networks would cause >5s blank screens, dropped submissions, and duplicate referrals on retry. |
| **P4. Interoperability** | Connector Registry (`lib/connectors/types.ts`): `upi-account-aggregator`, `credit-bureau-mock`, `scheme-eligibility-rules`, `lender-referral-mock` | Hardcoded mock JSON inside UI components could not be swapped cleanly for RBI-licensed Account Aggregator (Sahamati) FIPs or Bhashini/MFI APIs. |
| **P5. Auditability & Human Oversight** | Officer Queue (`/officer`), Case Decision (`/officer/cases/[id]`, `POST /api/officer/decision`), Masked Audit Log (`/officer/audit`, `GET /api/admin/audit`) | An unmonitored LLM could hallucinate loan approvals or discriminate silently; without DB-trigger append-only `audit_log`, decisions could be tampered with or unexplained. |
| **P6. Scale & Operations** | Health & Circuit Breaker (`GET /api/health`), Rate Limiter (`RATE_LIMIT_PER_MIN=30`), Daily AI Cap (`AI_DAILY_CALL_CAP=2000`) | A burst during harvest/festival credit camps or a Groq rate-limit outage would crash the app or blow through free-tier budgets. |

---

## 4. Architecture & End-to-End Sequence

### 4.1 System Architecture

```mermaid
flowchart TB
  subgraph Client["Borrower / CSC Helper PWA (Mobile-First, EN / HI / OR)"]
    UI["7-Step Journey & Assisted Mode\n(18px base, 48px+ targets, System Fonts)"]
    Voice["Voice Mic / Quick-Chip Fallback"]
    IDB["IndexedDB Offline Queue\n(creditsetu-offline-v1 + Idempotency-Key)"]
  end

  subgraph OfficerUI["Officer & Compliance Portal"]
    OQ["/officer & /officer/cases/[id]\n(SLA Queue + Written Decision)"]
    AuditUI["/officer/audit\n(Read-Only Masked Audit Viewer)"]
  end

  subgraph API["Next.js 15 App Router API (Zod + Auth + Rate Limit)"]
    Auth["Firebase ID Token / DEMO_MODE Headers"]
    RL["Rate Limit (30/min) & Idempotency Replay"]
    ConsentSvc["Consent & Withdrawal Cascade\n(/api/consent, /api/consent/withdraw)"]
    AssistSvc["Assisted Mode Session\n(/api/assist/start, /api/assist/end)"]
    Scoring["Deterministic Scoring Engine\n(lib/scoring/engine.ts)"]
    AI["AI Router + PII Tokenizer + Guardrails\n(lib/ai/pii.ts, router.ts, guardrails.ts)"]
    OfficerAPI["Officer & Audit APIs\n(/api/officer/*, /api/admin/audit)"]
  end

  subgraph Connectors["Pluggable Mock Adapters (Synthetic)"]
    C1["upi-account-aggregator"]
    C2["credit-bureau-mock"]
    C3["scheme-eligibility-rules"]
    C4["lender-referral-mock"]
  end

  subgraph Providers["External AI & Data Stores"]
    Groq["Tier 1: Groq Llama + Whisper STT"]
    Nim["Tier 2: NVIDIA NIM Nemotron"]
    Tpl["Tier 3: Deterministic Templates (EN/HI/OR)"]
    DB[("Neon Postgres (Drizzle ORM)\nAppend-only audit_log trigger")]
  end

  UI --> Voice --> API
  UI --> IDB -->|Online Flush| RL
  OfficerUI --> Auth --> OfficerAPI --> DB
  Auth --> RL --> ConsentSvc --> DB
  RL --> AssistSvc --> DB
  RL --> Scoring --> Connectors
  Scoring --> AI
  AI -->|"Masked Tokens (<USER_1>, <ACCT_1>)"| Groq
  Groq -->|Timeout / 429 / Fail| Nim
  Nim -->|Fail / Cap Reached| Tpl
  AI --> DB
```

### 4.2 End-to-End Request Sequence

```mermaid
sequenceDiagram
  actor U as Borrower / CSC Helper
  participant PWA as Client PWA + Offline Queue
  participant API as Next.js API (Auth + Zod + Idempotency)
  participant Conn as Connectors & Scoring Engine
  participant AI as PII Masker + AI Router + Guardrails
  participant Off as Officer Queue (/officer)
  participant Aud as Append-Only Audit Log (Postgres)

  U->>PWA: Select Lang (or/hi/en) + Optional Assisted Mode (CSC-OD-104)
  PWA->>API: POST /api/assist/start (if assisted)
  API->>Aud: Append ASSIST_STARTED (masked actorRef)
  U->>PWA: Toggle scopes & grant Consent
  PWA->>API: POST /api/consent (Idempotency-Key)
  API->>Aud: Append CONSENT_GIVEN
  U->>PWA: Speak / type question
  PWA->>API: POST /api/transcribe (Groq Whisper or textFallback)
  PWA->>API: POST /api/profile/build
  API->>Conn: Run 4 connectors + deterministic 0-100 score
  Conn->>Aud: Append CONNECTOR_CALL + PROFILE_BUILT
  PWA->>API: POST /api/explain
  API->>AI: maskPii() -> Groq -> NVIDIA -> Template -> checkGuardrails()
  alt confidence < 0.70 or needs_human or INSUFFICIENT_DATA
    AI->>Aud: Append LOW_CONFIDENCE_ESCALATION / GUARDRAIL_BLOCK
    API-->>PWA: Case status = NEEDS_OFFICER
  else Validated Explanation
    AI->>Aud: Append AI_EXPLANATION (tier, confidence, inputHash)
    API-->>PWA: Explanation + 3 Next Steps + Disclaimer
  end
  U->>PWA: Request Referral (queues in IndexedDB if offline)
  PWA->>API: POST /api/referrals (Idempotency-Key)
  API->>Aud: Append REFERRAL_CREATED (NEEDS_OFFICER, SLA 24h)
  Off->>API: GET /api/officer/queue -> POST /api/officer/decision (reason >= 15 chars)
  API->>Aud: Append OFFICER_APPROVED / REJECTED / INFO_REQUESTED
```

---

## 5. Setup Instructions & Environment Variables

### 5.1 Prerequisites
- Node.js `>= 20` (CI uses Node `22`) and `npm`
- Optional for full DB/AI mode: Neon Postgres database URL, Groq API key, NVIDIA NIM API key, Firebase project

### 5.2 Local Quickstart (`DEMO_MODE=true`)

You can run the entire app, unit tests, and Playwright smoke tests **without external API keys** using `DEMO_MODE=true`:

```bash
git clone <repo-url>
cd creditsetu-lite
npm install
cp .env.example .env.local
```

Ensure `.env.local` has `DEMO_MODE=true` (default in `.env.example`), then run:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the borrower journey and [http://localhost:3000/officer](http://localhost:3000/officer) for the Officer & Audit Console.

### 5.3 Database Setup (Optional Live Neon Postgres)

```bash
# Push/migrate Drizzle schema including append-only audit_log trigger
npx drizzle-kit migrate
# Seed synthetic personas, helpers, cases, and audit trail
npm run db:seed
```

### 5.4 Quality & Verification Commands

```bash
npm run lint        # ESLint
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm run test        # Vitest unit & integration tests
npm run build       # Production Next.js build (DEMO_MODE=true)
npm run test:e2e    # Playwright mobile-chromium smoke tests
```

### 5.5 Environment Variables (`.env.example`)

| Variable | Required? | Default / Example | Purpose |
| :--- | :--- | :--- | :--- |
| `GROQ_API_KEY` | Optional in Demo | `""` | Groq API key for Llama chat (`llama-3.1-8b-instant` / `llama-3.3-70b-versatile`) and Whisper STT (`whisper-large-v3-turbo`). |
| `NVIDIA_API_KEY` | Optional in Demo | `""` | NVIDIA NIM API key for Tier 2 fallback (`nvidia/llama-3.1-nemotron-70b-instruct`). |
| `DATABASE_URL` | Optional in Demo | `""` | Neon Postgres connection string; when unset in `DEMO_MODE=true`, uses in-memory demo store. |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Optional in Demo | `""` | Firebase Web SDK API key (client Auth). |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Optional in Demo | `""` | Firebase Auth domain. |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Optional in Demo | `""` | Firebase project ID. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Optional in Demo | `""` | Firebase Web App ID. |
| `FIREBASE_ADMIN_PROJECT_ID` | Optional in Demo | `""` | Firebase Admin SDK project ID for server ID-token verification. |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Optional in Demo | `""` | Firebase Admin service account email. |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Optional in Demo | `""` | Firebase Admin private key (escaped `\n` in env). |
| `APP_ENV` | Yes | `development` | Environment label (`development` \| `test` \| `ci` \| `production`). |
| `DEMO_MODE` | Yes | `true` | Enables synthetic demo auth (`x-demo-user`, `x-demo-role`), deterministic fallbacks, and demo banner. |
| `AI_TIMEOUT_MS` | Yes | `8000` | Per-provider upstream timeout in milliseconds before circuit-breaking. |
| `AI_DAILY_CALL_CAP` | Yes | `2000` | Maximum daily upstream LLM/STT calls before auto-switching to Tier 3 deterministic templates. |
| `AI_CONFIDENCE_THRESHOLD` | Yes | `0.70` | Explanations with `confidence < 0.70` auto-escalate to `NEEDS_OFFICER`. |
| `RATE_LIMIT_PER_MIN` | Yes | `30` | Per-user/IP sliding-window request limit on mutating and AI endpoints. |
| `SIMULATE_GROQ_FAIL` | No | `false` | Forces Groq outage simulation (Failure Drill F1). |
| `SIMULATE_NVIDIA_FAIL` | No | `false` | Forces NVIDIA NIM outage simulation (combine with above for F2). |
| `OFFICER_SLA_HOURS` | Yes | `24` | SLA window (hours) before pending `NEEDS_OFFICER` cases flag `slaBreached: true` (F10). |

---

## 6. Vercel Deployment Steps

1. Push the repository to GitHub and import the project in **Vercel** (Framework Preset: **Next.js**).
2. Add environment variables from `.env.example` in **Project Settings → Environment Variables**:
   - For a zero-secret judge/hackathon preview, set `DEMO_MODE=true`, `APP_ENV=production`, `AI_TIMEOUT_MS=8000`, `AI_DAILY_CALL_CAP=2000`, `AI_CONFIDENCE_THRESHOLD=0.70`, `RATE_LIMIT_PER_MIN=30`, `OFFICER_SLA_HOURS=24`.
   - For full live DB & AI, add `DATABASE_URL` (Neon pooled connection string), `GROQ_API_KEY`, `NVIDIA_API_KEY`, and Firebase keys, and run `npx drizzle-kit migrate && npm run db:seed`.
3. Deploy (`vercel --prod` or merge to `main`).
4. Verify deployment health at `https://<your-app>.vercel.app/api/health` (`ok: true`, `db.ok: true`).

---

## 7. Synthetic Demo Credentials & Personas

> All accounts, phone numbers, and financial histories are **100% synthetic**. Do **not** enter real Aadhaar, PAN, or bank credentials.

### 7.1 Demo Accounts (`DEMO_MODE=true`)

| Role | Identifier / Email | Password / OTP | Masked Ref | Use For |
| :--- | :--- | :--- | :--- | :--- |
| **Borrower (UI Phone OTP)** | Phone `9876543210` | OTP `123456` | Masked phone | Borrower mobile flow (`/`) |
| **Borrower (API Seeded)** | `user-demo-1` (`en`), `user-demo-2` (`hi`), `user-demo-3` (`or`) | Header `x-demo-user` / `x-demo-role: user` | `usr_***d1` .. `usr_***d3` | Seeded API & E2E cases |
| **Credit Officer (UI / API)** | `officer@creditsetu.demo` (`officer-demo-01` / `officer-demo-1`) | `demo-officer-2026` (or 1-click **Demo Officer**) | `OFF-1042` / `off_***d1` | Officer SLA queue (`/officer`, `/officer/cases/[id]`) |
| **Compliance Admin (UI / API)** | `admin@creditsetu.demo` (`admin-demo-01` / `admin-demo-1`) | Any `>=6` char password in demo (or 1-click **Demo Admin**) | `ADM-0001` / `adm_***d1` | Masked audit log (`/officer/audit`, `GET /api/admin/audit`) |
| **CSC Assisted Helpers** | `CSC-OD-104` (Centre `CUTTACK-09` / `OD-CTC-104`), `CSC-UP-209` (`UP-VNS-209`) | Borrower confirmation checkbox | Helper badge | Assisted Mode (`POST /api/assist/start`) |

### 7.2 Synthetic Borrower Personas (`data/personas.ts`)

- `gig-rider` (Ramesh Nayak — Gig Delivery Rider, Bhubaneswar, `NO_RECORD`)
- `veg-vendor` (Lakshmi Devi — Street Vegetable Vendor, Cuttack, `THIN_FILE`)
- `shg-member` (Sunita Swain — SHG Micro-Artisan, Puri, `isShgMember: true`)
- `college-student` (Arjun Verma — Part-Time Tutor, `THIN_FILE`, `manyEnquiries: true`)
- `small-farmer` (Harish Chandra Patel — Smallholder Farmer, Sambalpur, `NO_RECORD`)
- `tailor-shopkeeper` (Imran Ansari — Tailor, `LOW_SCORE`, `highUtilisation: true`)
- `domestic-worker` (Kavita Behera — Domestic Worker, Rourkela, `NO_RECORD`)
- `inconsistent-data` (Demo Drill Applicant — `< 3` months & `> 3x` UPI/ledger mismatch for Failure Drill F5)

---

## 8. Route Bundle Size Budget *(Measured via `next build`)*

Target budget: **≤ 150 KB** First Load JS per rural borrower route ([`docs/DECISIONS.md`](./docs/DECISIONS.md) D6). Shared JS across all routes: `103 kB` (`Next.js 15.5.29` / `React 19`).

| Route | First Load JS | Route Size | Status vs 150 KB Budget |
| :--- | :--- | :--- | :--- |
| `/` | `162 kB` | `15 kB` | `+12 kB` over target (bundles 5-step guided UI + `en`/`hi`/`or` dictionaries + `idb` offline queue) |
| `/timeline` | `148 kB` | `989 B` | Within budget (`<= 150 KB`) |
| `/officer` | `139 kB` | `3.46 kB` | Within budget (`<= 150 KB`) |
| `/officer/cases/[id]` | `143 kB` | `7.48 kB` | Within budget (`<= 150 KB`) |
| `/officer/audit` | `139 kB` | `3.93 kB` | Within budget (`<= 150 KB`) |
| `/api/*` (14 Node routes) | `103 kB` | `157 B` | Server-only Node runtime |

---

## 9. Explicit Limitations & Non-Goals

- **Not a Credit Bureau / CIBIL Score**: The `0–100` Cash-Flow Readiness score is an educational, indicative metric derived from synthetic data—not an official CIBIL, Experian, CRIF, or Equifax bureau score.
- **Not a Loan Offer or Approval**: CreditSetu Lite never guarantees loan approval, interest rates, or sanction amounts; all referrals require manual review by a human credit officer at a partner institution.
- **Synthetic Data Only**: All Account Aggregator, Bureau, Scheme, and Lender connectors (`lib/connectors/`) use synthetic fixtures; no live RBI AA FIP, UIDAI eKYC, or core banking integrations are active in this release.
- **No Raw PII Storage in AI/Audit Paths**: Names, phone numbers, Aadhaar, PAN, and UPI/bank account numbers are masked before LLM calls (`lib/ai/pii.ts`) and omitted from `audit_log`.

---

## 10. Documentation Index

- [API Specification](./docs/API.md)
- [Architecture & Engineering Decisions](./docs/DECISIONS.md)
- [Privacy, Consent & Retention](./docs/PRIVACY.md)
- [Scale, Cost Model & Odisha Rollout](./docs/SCALE.md)
- [Failure Drills & Runbook (F1–F10)](./docs/FAILURE_DRILL.md)
- [Agent Card](./docs/AGENT_CARD.md)
- [3-Minute Live Demo Script](./docs/DEMO_SCRIPT.md)
- [10-Slide Hackathon Pitch Deck Outline](./docs/DECK_OUTLINE.md)
