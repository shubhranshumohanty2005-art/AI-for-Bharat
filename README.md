# CreditSetu Lite

> **Illustrative Cash-Flow Readiness & Credit Explainer (Synthetic Data Only)**  
> Built for **Code Relay 5.0 (IIT Bhubaneswar)** — *AI for Bharat* Track (Problem Statement 3: FinTech & Financial Inclusion).

CreditSetu Lite is a voice-first, multilingual (**Odia / Hindi / English**) Credit Readiness Builder & Explainer for first-time and thin-file borrowers. It pairs deterministic alternative cash-flow scoring with Account Aggregator-inspired granular consent, strict PII tokenization, a 3-tier AI circuit breaker (**Groq Llama → NVIDIA NIM → Deterministic Templates**), offline-first IndexedDB queuing, **Firebase Authentication** (with custom role claims), **Cloud Firestore** persistence, and mandatory human credit-officer oversight on every referral.

---

## 1. Prerequisites

| Requirement | Version / Notes | Needed For |
|---|---|---|
| **Node.js** | `>= 20.x` (CI runs **Node 22**) | Next.js 15 app, API routes, scripts, Vitest, Playwright |
| **npm** | `>= 10.x` | Dependency management & workspace scripts |
| **Java JDK** | `>= 17` (recommended **21**) | Local **Firebase Emulator Suite** (Auth + Firestore) |
| **Firebase CLI** | `firebase-tools` (`npm i -g firebase-tools` or `npx firebase-tools`) | Running local emulators & deploying `firestore.rules` / `firestore.indexes.json` |
| **AI Keys (Optional locally)** | `GROQ_API_KEY`, `NVIDIA_API_KEY` | Live Tier-1 Groq / Whisper STT & Tier-2 NVIDIA NIM (falls back to Tier-3 templates if omitted) |

---

## 2. Firebase Project & Local Setup

### 2.1 Local Development (Firebase Emulator Suite — Zero Cloud Secrets Needed)

1. **Install dependencies & copy env file:**
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. **Enable Emulator flags in `.env.local`:**
   ```env
   APP_ENV=development
   USE_FIREBASE_EMULATOR=true
   FIREBASE_PROJECT_ID=ai-for-bharat-8dee3
   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080

   NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true
   NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
   NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=ai-for-bharat-8dee3
   NEXT_PUBLIC_FIREBASE_API_KEY=demo-api-key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=ai-for-bharat-8dee3.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_APP_ID=1:641959013915:web:demo
   ```
3. **Start Emulators + Seed + Next.js dev server:**
   ```bash
   # Terminal 1: Start Auth (9099), Firestore (8080), and Emulator UI (4000)
   npm run emulators:start

   # Terminal 2: Seed synthetic Firebase Auth accounts, custom claims, and Firestore collections
   npm run seed

   # Start Next.js dev server (or run emulators + Next.js together via npm run dev:all)
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (Landing / Borrower Journey), [http://localhost:3000/login](http://localhost:3000/login) (Borrower Login), [http://localhost:3000/officer/login](http://localhost:3000/officer/login) (Officer & Compliance Admin Login), and [http://127.0.0.1:4000](http://127.0.0.1:4000) (Firebase Emulator UI).

### 2.2 Live Firebase Project Setup (`ai-for-bharat-8dee3`)

1. Open the [Firebase Console](https://console.firebase.google.com/) and select project **`ai-for-bharat-8dee3`** (or your own Firebase project).
2. **Authentication → Sign-in method:** Enable **Email/Password**.
3. **Firestore Database:** Create database in **Native mode** (e.g. `asia-south1` / Mumbai).
4. **Project Settings → General → Your apps:** Register a Web App and copy `NEXT_PUBLIC_FIREBASE_*` keys into `.env.local`.
5. **Project Settings → Service accounts:** Generate a new private key JSON (save outside git or as `./service-account.json`, which is gitignored) and set **either**:
   - `FIREBASE_SERVICE_ACCOUNT_PATH=./service-account.json`, **or**
   - `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, and `FIREBASE_ADMIN_PRIVATE_KEY`.
6. **Deploy Firestore Rules & Composite Indexes:**
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## 3. Environment Variables Reference (`.env.example`)

> `DATABASE_URL` (Neon Postgres) and `DEMO_MODE` (`x-demo-user` / `x-demo-role` bypasses) have been **removed**. All sessions use real Firebase Auth ID tokens against either live Firebase or the local Firebase Emulator Suite.

### 3.1 Firebase Client SDK (`NEXT_PUBLIC_*`)

| Variable | Required | Default / Example | Description |
|---|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Yes | `AIzaSy...` / `demo-api-key` | Firebase Web App API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Yes | `ai-for-bharat-8dee3.firebaseapp.com` | Firebase Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Yes | `ai-for-bharat-8dee3` | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Optional | `ai-for-bharat-8dee3.firebasestorage.app` | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Optional | `641959013915` | Firebase messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Yes | `1:641959013915:web:...` | Firebase Web App ID |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Optional | `G-...` | Analytics measurement ID |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATOR` | Local Dev/Test | `false` (`true` for emulator) | Connects client `firebase/auth` & `firebase/firestore` to local emulators |
| `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` | Local Dev/Test | `127.0.0.1:9099` | Client Auth emulator `host:port` |
| `NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST` | Local Dev/Test | `127.0.0.1:8080` | Client Firestore emulator `host:port` |

### 3.2 Firebase Admin SDK & Emulators (Server / Scripts)

| Variable | Required | Default / Example | Description |
|---|---|---|---|
| `FIREBASE_PROJECT_ID` | Yes | `ai-for-bharat-8dee3` | Server Firebase project ID |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Live (alt to inline) | `./service-account.json` | Path to Firebase Admin SDK JSON (gitignored) |
| `FIREBASE_ADMIN_PROJECT_ID` | Live (alt to path) | `ai-for-bharat-8dee3` | Admin SDK project ID |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Live (alt to path) | `firebase-adminsdk-...@...` | Admin SDK service account email |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Live (alt to path) | `"-----BEGIN PRIVATE KEY-----\n..."` | Admin SDK PEM private key (escaped `\n`) |
| `USE_FIREBASE_EMULATOR` | Local Dev/Test | `false` (`true` for emulator) | Configures Admin SDK for local Auth & Firestore emulators |
| `FIREBASE_AUTH_EMULATOR_HOST` | Local Dev/Test | `127.0.0.1:9099` | Admin SDK Auth emulator endpoint |
| `FIRESTORE_EMULATOR_HOST` | Local Dev/Test | `127.0.0.1:8080` | Admin SDK Firestore emulator endpoint |

### 3.3 AI Providers & Application Controls

| Variable | Required | Default | Description |
|---|---|---|---|
| `GROQ_API_KEY` | For Tier-1 AI & Whisper | — | Groq API key (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `whisper-large-v3-turbo`) |
| `NVIDIA_API_KEY` | For Tier-2 AI | — | NVIDIA NIM API key (`nvidia/llama-3.1-nemotron-70b-instruct`) |
| `APP_ENV` | Yes | `development` | `development` \| `test` \| `ci` \| `production` |
| `AI_TIMEOUT_MS` | No | `8000` | Upstream LLM/STT timeout (ms) before circuit breaking |
| `AI_DAILY_CALL_CAP` | No | `2000` | Daily AI call cap before auto-routing to Tier-3 templates |
| `AI_CONFIDENCE_THRESHOLD` | No | `0.70` | Auto-escalation threshold to `NEEDS_OFFICER` |
| `RATE_LIMIT_PER_MIN` | No | `30` | Sliding-window limit per IP and per user |
| `SIMULATE_GROQ_FAIL` | No | `false` | Failure drill toggle for Groq outage (F1) |
| `SIMULATE_NVIDIA_FAIL` | No | `false` | Failure drill toggle for NVIDIA outage (F2) |
| `OFFICER_SLA_HOURS` | No | `24` | Case SLA deadline window in hours (F8) |

---

## 4. Cloud Firestore Schema Map (`docs/firestore-schema.md`)

All sensitive collections (`consents`, `profiles`, `cases`, `referrals`, `officer_actions`, `audit_log`, `idempotency_keys`, `rate_limits`, `helpers`) are written **server-side only** via `firebase-admin/firestore` in Next.js API routes. Client writes to those collections are denied by `firestore.rules`.

| Collection | Document ID | Key Fields & Denormalization | Client Rule Intent |
|---|---|---|---|
| `users` | `{uid}` (Firebase UID) | `id`, `role` (`user\|officer\|admin`), `maskedRef`, `preferredLang`, `personaRef`, `fullName`, `mobile`, `userCategory`, `email`, `createdAt`, `updatedAt` | Read own doc (`admin` reads any); create/update own doc without escalating `role`; delete denied |
| `helpers` | `{helperId}` (e.g. `CSC-OD-104`) | `id`, `displayLabel`, `centreCode`, `active`, `createdAt` | Read if signed in; write denied |
| `consents` | `{consentId}` (UUID v4) | `id`, `userId`, `scopes[]`, `purpose`, `dataTypes[]`, `fiTypes[]`, `validFrom`, `validTo`, `status` (`ACTIVE\|WITHDRAWN\|EXPIRED`), `lang`, `helperId`, `withdrawnAt`, `createdAt` | Read own (`userId == uid`) or `officer\|admin`; write denied |
| `profiles` | `{profileId}` (UUID v4) | `id`, `userId`, `consentId`, `personaRef`, `score`, `band`, `reasons[]`, `subScores[]`, `dataSufficient`, `sourcesUsed[]`, `degraded`, `synthetic: true`, `expiresAt`, `builtAt` | Read own or `officer\|admin`; write denied (deleted atomically on consent withdrawal) |
| `cases` | `{caseId}` (UUID v4) | `id`, `userId`, `maskedUserRef` (denormalized), `consentId`, `profileId`, `personaRef`, `lang`, `status`, `userQuery`, `helperId`, `assistedMode`, `explanation`, `aiTier`, `confidence`, `needsHuman`, `escalationReason`, `timeline[]`, `slaDueAt`, `slaBreached`, `createdAt`, `updatedAt` | Read own or `officer\|admin`; write denied |
| `referrals` | `{referralId}` (UUID v4) | `id`, `caseId`, `userId` (denormalized), `lenderRef`, `externalRef`, `status`, `officerId`, `reason`, `decidedAt`, `createdAt` | Read own or `officer\|admin`; write denied |
| `officer_actions` | `{actionId}` (UUID v4) | `id`, `caseId`, `referralId`, `officerId`, `decision` (`APPROVED\|REJECTED\|INFO_REQUESTED`), `reason`, `createdAt` | Read if `officer\|admin`; write denied |
| `audit_log` | `{eventId}` (UUID v4) | `id`, `ts`, `actorType`, `actorRef` (masked), `actorRefLower`, `role`, `action`, `caseId`, `modelTier`, `confidence`, `inputHash`, `outputSummary`, `metadata` | Read `admin` only; **all client create/update/delete denied** (append-only) |
| `idempotency_keys` | `{sha256Key}` | `key` (`${uid}:${route}:${idempotencyKey}`), `route`, `responseHash`, `statusCode`, `responseBody`, `createdAt` | Server-only (`read, write: if false`) |
| `rate_limits` | `{sanitizedBucketKey}` | `bucketKey`, `count`, `windowStart`, `updatedAt` | Server-only (`read, write: if false`) |

### Required Composite Indexes (`firestore.indexes.json`)
- `cases`: `(userId ASC, createdAt DESC)` and `(status ASC, createdAt DESC)`
- `profiles`: `(userId ASC, builtAt DESC)`
- `referrals`: `(caseId ASC, createdAt DESC)`
- `audit_log`: `(action ASC, ts DESC)`, `(caseId ASC, ts DESC)`, and `(action ASC, caseId ASC, ts DESC)`

---

## 5. Authentication & Authorization Flow (`docs/auth-contract.md`)

```text
+-----------------------+        signInWithEmailAndPassword /        +-------------------------+
|  Browser Client       |        createUserWithEmailAndPassword      |  Firebase Auth          |
|  (AuthProvider.tsx)   | -----------------------------------------> |  (Cloud or :9099 Emu)   |
+-----------------------+                                            +-------------------------+
            |                                                                     |
            |  1. idToken = await user.getIdToken()                               |
            |  2. claims  = (await user.getIdTokenResult()).claims.role           |
            v                                                                     |
+-----------------------+   Authorization: Bearer <firebaseIdToken>   +-------------------------+
|  API Clients          | ------------------------------------------> |  Next.js API Routes     |
|  userClient.ts        |                                             |  lib/auth/session.ts    |
|  officer/_lib/api.ts  |   POST /api/auth/profile (on signup/login)  |  verifyIdToken(token)   |
|  offline/queue.ts     |                                             +-------------------------+
+-----------------------+                                                         |
                                                                                  v
                                                                     +--------------------------+
                                                                     |  AuthSession             |
                                                                     |  - userId: decoded.uid   |
                                                                     |  - role: claim || "user" |
                                                                     |  - maskedRef             |
                                                                     |  - authMode: "firebase"  |
                                                                     +--------------------------+
                                                                                  |
                                            +-------------------------------------+-------------------------------------+
                                            |                                     |                                     |
                                            v                                     v                                     v
                                   role === "user"                       role === "officer"                    role === "admin"
                              (Own cases & consents only;            (Officer queue & decisions;            (Read-only audit log
                               IDOR -> 403 forbidden)                 decisions require "officer")           & admin overview)
```

- **No Legacy Bypasses:** `x-demo-user`, `x-demo-role`, `creditsetu_demo_session` cookies, and hardcoded OTP `123456` are eliminated. Quick Demo buttons on `/login` and `/officer/login` sign into real seeded Firebase Auth accounts using `signInWithEmailAndPassword`.
- **Error Contract:** Missing/invalid/expired tokens return `401 Unauthorized` (`UNAUTHORIZED` / `errors.invalid_token`); insufficient role claims or cross-user IDOR attempts return `403 Forbidden` (`FORBIDDEN` / `errors.idor_forbidden`).

---

## 6. Custom-Claim Role Setup (`scripts/set-role.ts`)

Role authorization is driven by Firebase Auth **custom claims** (`role: "user" | "officer" | "admin"`), mirrored to `users/{uid}.role` in Firestore:

```bash
# Promote a user to Credit Officer (updates Firebase Auth custom claim + users/{uid}.role)
npm run set-role -- --uid <firebase-uid> --role officer

# Or look up by email
npm run set-role -- --email officer1@creditsetu.demo --role officer

# Promote to Compliance Admin
npm run set-role -- --email admin@creditsetu.demo --role admin

# Revert to standard Borrower
npm run set-role -- --uid <firebase-uid> --role user
```

> **Note:** After changing a user's custom claim, the client must refresh its ID token (`await auth.currentUser.getIdToken(true)` or sign out and sign back in) so the new `role` claim appears in `Authorization: Bearer <token>`.

---

## 7. Seeding & Postgres Migration Usage

### 7.1 Seed Emulator or Live Firestore (`scripts/seed.ts`)

```bash
# Seed synthetic Firebase Auth accounts, custom claims, helpers, consents, profiles, cases, referrals & audit log
npm run seed

# Wipe seeded data first and perform a clean re-seed
npm run seed:reset
```

Seeded demo accounts (100% synthetic):

| Role | Email | Password | Masked Ref | Route |
|---|---|---|---|---|
| **Borrower (`en`)** | `ramesh@creditsetu.demo` | `demo-borrower-2026` | `usr_***d1` | `/login` → `/dashboard` |
| **Borrower (`hi`)** | `lakshmi@creditsetu.demo` | `demo-borrower-2026` | `usr_***d2` | `/login` → `/dashboard` |
| **Borrower (`or`)** | `meera@creditsetu.demo` | `demo-borrower-2026` | `usr_***d3` | `/login` → `/dashboard` |
| **Credit Officer** | `officer1@creditsetu.demo` | `demo-officer-2026` | `off_***d1` | `/officer/login` → `/officer/dashboard` |
| **Compliance Admin** | `admin@creditsetu.demo` | `demo-admin-2026` | `adm_***d1` | `/officer/login` → `/admin/dashboard` |

### 7.2 One-Time Migration from Legacy Neon Postgres (`scripts/migrate-from-postgres.ts`)

If migrating historical records from a legacy Postgres database into Cloud Firestore:

```bash
# Set SOURCE_DATABASE_URL (or legacy PG connection string) plus target Firebase Admin / Emulator env vars:
SOURCE_DATABASE_URL="postgresql://..." npx tsx scripts/migrate-from-postgres.ts

# Dry-run without writing to Firestore:
SOURCE_DATABASE_URL="postgresql://..." npx tsx scripts/migrate-from-postgres.ts --dry-run
```

The script reads all 10 legacy tables, converts timestamps to Firestore `Timestamp`, applies denormalized fields (`cases.maskedUserRef`, `referrals.userId`, `audit_log.actorRefLower`), writes via batched Firestore commits (`<= 500` ops/batch), and provisions matching Firebase Auth users + custom claims.

---

## 8. Firebase Emulator Usage & Scripts Reference

Fixed emulator ports defined in `firebase.json`:
- **Firebase Auth Emulator:** `127.0.0.1:9099`
- **Cloud Firestore Emulator:** `127.0.0.1:8080`
- **Firebase Emulator UI:** `127.0.0.1:4000`

### Scripts Reference (`package.json`)

| Script | Command | Description |
|---|---|---|
| `npm run dev` | `next dev` | Start Next.js development server (`http://localhost:3000`) |
| `npm run emulators:start` | `firebase emulators:start --only auth,firestore` | Start local Auth + Firestore emulators & UI |
| `npm run dev:all` | Concurrent emulators + seed + Next.js dev | One-command full local stack |
| `npm run seed` | `tsx scripts/seed.ts` | Idempotently seed Auth accounts + Firestore data |
| `npm run seed:reset` | `tsx scripts/seed.ts --reset` | Clear and re-seed Firestore & Auth emulator |
| `npm run set-role` | `tsx scripts/set-role.ts` | Set `role` custom claim (`user \| officer \| admin`) |
| `npm run build` | `next build` | Build production Next.js bundle |
| `npm run start` | `next start` | Serve production Next.js build |
| `npm run lint` | `next lint` | Run ESLint (`@typescript-eslint/no-explicit-any: error`) |
| `npm run typecheck` | `tsc --noEmit` | Run strict TypeScript type-checking |
| `npm run test` | `vitest run` | Run Vitest unit & integration suite (uses in-memory Firebase shim by default, or live emulators when `FIRESTORE_EMULATOR_HOST` & `FIREBASE_AUTH_EMULATOR_HOST` are set) |
| `npm run test:e2e` | `playwright test` | Run Playwright mobile-chromium smoke suite against emulator-backed Next.js server |

---

## 9. Deployment Notes

### 9.1 Vercel (Recommended for Next.js App Router)
1. Import the repository in **Vercel** (Framework Preset: **Next.js**).
2. Add all `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_PROJECT_ID`, `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, and app control variables (`APP_ENV=production`, `USE_FIREBASE_EMULATOR=false`, `NEXT_PUBLIC_USE_FIREBASE_EMULATOR=false`).
3. Ensure `next.config.ts` CSP `connect-src` includes `https://*.googleapis.com`, `https://identitytoolkit.googleapis.com`, `https://securetoken.googleapis.com`, `https://firestore.googleapis.com`, `https://api.groq.com`, and `https://integrate.api.nvidia.com`.
4. Deploy `firestore.rules` and `firestore.indexes.json` via `firebase deploy --only firestore` before opening traffic.
5. Verify live health at `https://<your-domain>/api/health` (`ok: true`, `db.ok: true`, `db.mode: "firestore"`).

### 9.2 Google Cloud Run / Firebase App Hosting
- Build the production Next.js server (`npm run build && npm run start`) on port `3000` (or `$PORT`).
- On Cloud Run / App Hosting attached to the same GCP project (`ai-for-bharat-8dee3`), `firebase-admin` can use Application Default Credentials (ADC) or the `FIREBASE_ADMIN_*` environment secrets from Secret Manager.
- Firebase Hosting can proxy SSR routes to Cloud Run (`rewrites: [{ source: "**", run: { serviceId: "creditsetu-lite" } }]`) while hosting static assets.

---

## 10. Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| `401 errors.firebase_not_configured` | Server cannot locate Admin credentials or emulator host | Set `USE_FIREBASE_EMULATOR=true` + `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` locally, or configure `FIREBASE_SERVICE_ACCOUNT_PATH` / `FIREBASE_ADMIN_*` in production. |
| Officer/Admin receives `403 FORBIDDEN` right after `npm run set-role` | Browser holds an older cached ID token without the updated `role` claim | Sign out and sign back in, or trigger `getIdToken(true)` to force-refresh custom claims. |
| `emulators:start` fails with port in use (`9099` / `8080` / `4000`) | Stale emulator JVM process from an earlier run | Stop existing Java/Firebase processes and retry `npm run emulators:start`. |
| `FAILED_PRECONDITION: The query requires an index` in Cloud Firestore | Composite index not yet deployed in live Firebase | Run `firebase deploy --only firestore:indexes` and wait for index build to complete. |
| CSP blocked Firebase Auth / Firestore requests in browser console | Custom domain or emulator URL missing in `next.config.ts` | Check `connect-src` in `next.config.ts` includes `127.0.0.1:9099`, `127.0.0.1:8080`, `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, and `firestore.googleapis.com`. |
| `npm run test` runs without Java/Emulators installed | Normal behavior — Vitest uses the in-memory Firebase Admin shim (`tests/unit/helpers/firebaseTestMock.ts`) unless `FIRESTORE_EMULATOR_HOST` and `FIREBASE_AUTH_EMULATOR_HOST` are set | To run Vitest directly against real emulators, start emulators and export both `*_EMULATOR_HOST` variables before `npm run test`. |

---

## 11. Explicit Limitations & Documentation Index

- **Not a Credit Bureau / CIBIL Score:** The `0–100` Cash-Flow Readiness score is an educational, indicative metric derived from synthetic data—never an official CIBIL, Experian, CRIF, or Equifax score.
- **Not a Loan Offer or Approval:** All referrals require manual review by a human credit officer at a partner institution.
- **Synthetic Data Only:** All Account Aggregator, Bureau, Scheme, and Lender connectors (`lib/connectors/`) use synthetic fixtures.

### Documentation Index
- [Migration Blueprint](./docs/MIGRATION_BLUEPRINT.md)
- [Cloud Firestore Schema Contract](./docs/firestore-schema.md)
- [Auth Contract](./docs/auth-contract.md)
- [Environment & Emulator Contract](./docs/env-contract.md)
- [Repository Interfaces Contract](./docs/repository-interfaces.md)
- [API Specification](./docs/API.md)
- [Architecture & Engineering Decisions](./docs/DECISIONS.md)
- [Privacy, Consent & Retention](./docs/PRIVACY.md)
- [Failure Drills & Runbook (F1–F10)](./docs/FAILURE_DRILL.md)
