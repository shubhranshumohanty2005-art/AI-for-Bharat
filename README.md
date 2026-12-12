<div align="center">

# CreditSetu Lite (`AI-for-Bharat`)

**Voice-First, Multilingual Cash-Flow Readiness Builder & Credit Explainer for First-Time Borrowers**  
*Next.js 15 App Router · Firebase Authentication (Custom Claims) · Cloud Firestore · Groq & NVIDIA NIM AI*

[![CI](https://github.com/shubhranshumohanty2005-art/AI-for-Bharat/actions/workflows/ci.yml/badge.svg)](https://github.com/shubhranshumohanty2005-art/AI-for-Bharat/actions/workflows/ci.yml)
[![CodeQL](https://github.com/shubhranshumohanty2005-art/AI-for-Bharat/actions/workflows/codeql.yml/badge.svg)](https://github.com/shubhranshumohanty2005-art/AI-for-Bharat/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/shubhranshumohanty2005-art/AI-for-Bharat?include_prereleases&label=release)](https://github.com/shubhranshumohanty2005-art/AI-for-Bharat/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)](https://vercel.com/new/clone?repository-url=https://github.com/shubhranshumohanty2005-art/AI-for-Bharat)
[![Last Commit](https://img.shields.io/github/last-commit/shubhranshumohanty2005-art/AI-for-Bharat)](https://github.com/shubhranshumohanty2005-art/AI-for-Bharat/commits/main)

</div>

> **Illustrative Cash-Flow Readiness & Credit Explainer (Synthetic Data Only)**  
> CreditSetu Lite computes an educational `0–100` Cash-Flow Readiness score from synthetic alternative financial signals. It is **not** an official CIBIL / credit bureau score and **not** an automated loan approval. Every referral requires human credit-officer review.

---

## Live Demo

- **Production Deployment (Vercel):** [https://ai-for-bharat-two.vercel.app](https://ai-for-bharat-two.vercel.app)
- **Health Endpoint:** [https://ai-for-bharat-two.vercel.app/api/health](https://ai-for-bharat-two.vercel.app/api/health)
- **Repository:** [shubhranshumohanty2005-art/AI-for-Bharat](https://github.com/shubhranshumohanty2005-art/AI-for-Bharat)

---

## 1. Key Features

- **Multilingual & Voice-First (`en` / `hi` / `or`):** Full English, Hindi, and Odia borrower UI (`lib/i18n/`) with browser SpeechSynthesis/SpeechRecognition plus Groq Whisper STT (`/api/transcribe`).
- **Firebase Authentication + Custom Role Claims:** Modular `firebase/auth` v11 client (`AuthProvider`) and `firebase-admin/auth` server ID-token verification (`lib/auth/session.ts`) enforcing `user`, `officer`, and `admin` roles.
- **Cloud Firestore Persistence (`10` Collections):** Atomic read-before-write transactions (`lib/db/store.ts`), strict `firestore.rules` (deny-by-default, owner/staff scoping, append-only `audit_log`), and 7 composite indexes (`firestore.indexes.json`).
- **AA-Inspired Granular Consent & One-Tap Withdrawal:** Scope-limited data access (`upi_summary`, `ledger`, `bill_payments`, `bureau_mock`) with atomic profile deletion and case/referral closure on withdrawal (`/api/consent/withdraw`).
- **Deterministic Scoring + 3-Tier AI Circuit Breaker:** 5-factor cash-flow readiness scoring (`lib/scoring/engine.ts`) with strict pre-LLM PII tokenization (`lib/ai/pii.ts`) and automatic failover: **Groq Llama → NVIDIA NIM → Deterministic Templates**.
- **Offline-First PWA Queue & Service Worker (`creditsetu-v2`):** IndexedDB (`idb`) mutation buffer (`lib/offline/queue.ts`) with `Idempotency-Key` deduplication, cache-first static assets, SWR public GET endpoints, strict network-only private APIs, and an interactive "New version available" refresh prompt.
- **Dark Mode & Design Tokens (`light` / `dark` / `system`):** Deep navy/slate dark theme (`[data-theme="dark"]`) paired with amber accents, WCAG AA-verified contrast (`>= 4.5:1`), zero-FOUC `<head>` initialization script (`THEME_INIT_SCRIPT`), `localStorage` + cookie persistence, and an accessible `ThemeToggle` across landing, auth, borrower, officer, and admin shells.
- **Role-Aware Landing & Staff Portals:** Signed-out landing shows clear Borrower (`/login`, `/register`), Officer (`/officer/login`), and Admin (`/officer/login?role=admin`) entry cards with zero anonymous `/dashboard` links; signed-in visitors see a single role-aware dashboard CTA + Sign out; direct protected visits redirect with `?next=`.
- **Caching & Performance Layer:** Unified `lib/cache/index.ts` (`get`/`set`/`del`/`wrap`/tag & prefix invalidation) supporting Upstash Redis (`@upstash/redis`) with bounded in-memory LRU fallback, 250ms timeout + fail-open circuit breaker, Redis atomic rate limiting, SWR client hooks, and `GET /api/health` cache diagnostics.
- **Human Officer & Compliance Admin Portals:** SLA-tracked officer review queue (`/officer/queue`, `/officer/cases/[id]`), mandatory written decision reasons (`>= 15` chars), and immutable admin audit logs + user management (`/admin/dashboard`, `/officer/audit`).

---

## 2. Architecture & Auth Flow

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
|  officer/_lib/api.ts  |   GET/POST/PATCH /api/auth/profile          |  verifyIdToken(token)   |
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
                               IDOR -> 403 forbidden)                 decisions require "officer")           & user status mgmt)
```

---

## 2A. Caching & Theming Architecture

```text
+-------------------------------------------------------------------------+
| Browser Client (ThemeProvider + SWR + Service Worker creditsetu-v2)     |
| - Theme: <head> inline script sets data-theme before paint (no FOUC)    |
| - SWR (lib/hooks/useDashboardData.ts): dedupe, focus revalidate, retry  |
| - SW (public/sw.js):                                                    |
|   * Static /_next/static/* & /icons/* -> Cache-First (1y immutable)     |
|   * Public GET (/api/schemes, /manifest.json) -> Stale-While-Revalidate |
|   * Private /api/* & Authorization headers -> Network-Only (no-store)   |
+-------------------------------------------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| Next.js API Routes (lib/cache/index.ts + lib/api/middleware.ts)         |
| - Private routes: Cache-Control: private, no-store + Vary: Authorization  |
| - Public GET /api/schemes: unstable_cache + s-maxage=300                |
| - Cache keys: creditsetu:v1:<scope>:<id> (per-user strictly by uid)     |
| - Timeout: <= 250ms | Fail-Open Circuit Breaker (3 errors -> 30s open)  |
|                                                                         |
|   [Driver A: Upstash Redis (@upstash/redis)]                            |
|   - Atomic rate limit (INCR + PEXPIRE) + shared cache across instances  |
|   - Fallback when env absent/unhealthy ---> [Driver B: In-Memory LRU]   |
+-------------------------------------------------------------------------+
                                    | (miss or mutation invalidation)
                                    v
+-------------------------------------------------------------------------+
| Cloud Firestore (lib/db/store.ts)                                       |
| - Explicit tag/key invalidation on every write transaction              |
| - select() projections, query limits, batch db.getAll()                 |
+-------------------------------------------------------------------------+
```

### Enabling Upstash Redis in Production (Optional)
The app works out-of-the-box with the bounded in-memory LRU fallback (`cache.driver: "memory"`). To share cache and rate-limit counters across serverless instances:
1. Create a free Redis database at [Upstash Console](https://console.upstash.com/) and copy the **REST URL** and **REST Token**.
2. Add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in **Vercel → Project Settings → Environment Variables (Production)** (Vercel KV variables `KV_REST_API_URL` / `KV_REST_API_TOKEN` are also accepted).
3. Redeploy and verify `cache.driver === "redis"` and `cache.ok === true` at `GET /api/health`.

---

## 2B. Performance & caching

### Architecture (text)

CreditSetu uses a **two-tier cache** on the server:

- **L1:** bounded in-memory LRU (microseconds, single-instance). Hit on the first request of a burst; serves stale-while-revalidate in the background.
- **L2:** Upstash Redis (shared across serverless instances). One round trip per miss via pipeline/Lua; TTLs are jittered with `crypto.randomInt` to avoid thundering herds.

The cache has a **fail-open circuit breaker** (3 errors -> open for ~30s; single-probe half-open). When Redis is absent, slow, or the breaker is open, the app falls back to L1 and continues serving — requests never block on Redis. `GET /api/health` reports `cache { driver, ok, latencyMs, hitRatio, circuit }`.

Rate limiting uses Redis `INCR` + `PEXPIRE` when Upstash is configured, otherwise a bounded in-memory sliding window (no per-request Firestore transaction).

### Function region

`vercel.json` pins all functions to `["bom1"]` (Mumbai), co-located with Firestore (`asia-south1`). Confirm via `x-vercel-id` on any response: `bom1::bom1::...` means edge pop `bom1` and function region `bom1`. A second segment of `iad1` means the function is running in N. Virginia and will incur extra cross-region RTT to Firestore/Redis.

### Reading `Server-Timing`

Every API response includes a `Server-Timing` header, e.g.:

```
Server-Timing: auth;dur=0.4, cache;dur=5.1, db;dur=14.7, total;dur=15.0
```

- `auth` — ID-token verification + session lookup
- `cache` — L1/L2 Redis lookup or write
- `db` — Firestore read/write
- `total` — total handler time

Use these to tell whether slowness is auth, cache, or the database.

### `CACHE_ENABLED=false`

Set `CACHE_ENABLED=false` (Vercel Production env vars) to disable server response/query caching entirely. The app still works; L1/L2 become no-ops. Use this to isolate whether a stale or slow response is coming from the cache layer.

### Slow-response troubleshooting

| Symptom | Check | Fix |
|---|---|---|
| `cache.driver: "memory"` when Redis expected | `GET /api/health`; Vercel Production env vars | Add `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`, redeploy |
| `cache.ok: false` / `circuit: "open"` | `GET /api/health` `cache.latencyMs` | Redis slower than ~250 ms; breaker tripped. Confirm Upstash region matches `bom1` (Mumbai) at console.upstash.com |
| `x-vercel-id` contains `iad1` | Response headers | `vercel.json` regions should be `["bom1"]`; redeploy |
| `missingEnv` lists `FIREBASE_ADMIN_*` | `GET /api/health` | Add the three Admin vars in Vercel and redeploy (see §9) |
| High `auth;dur` | `Server-Timing` `auth;dur=...` | ID-token verification is slow; ensure `missingEnv` is empty and Admin SDK is initialized |
| High `db;dur` | `Server-Timing` `db;dur=...` | Firestore query missing an index or scanning unbounded collections |
| Cold start on first request | First TTFB much higher than warm | Normal serverless cold start; subsequent requests warm up |

---

## 3. Cloud Firestore Schema Map (`docs/firestore-schema.md`)

All sensitive domain collections are written **server-side only** via `firebase-admin/firestore` inside Next.js API route handlers; client writes are blocked by `firestore.rules`.

| Collection | Document ID | Key Fields & Denormalization | Client Security Rule |
|---|---|---|---|
| `users` | `{uid}` (Firebase UID) | `id`, `role` (`user\|officer\|admin`), `maskedRef`, `preferredLang`, `personaRef`, `fullName`, `mobile`, `userCategory`, `email`, `authProvider`, `providers[]`, `emailVerified`, `status`, `createdAt`, `updatedAt` | Read own (`admin` reads any); create/update own without escalating `role`; delete denied |
| `helpers` | `{helperId}` | `id`, `displayLabel`, `centreCode`, `active`, `createdAt` | Read if signed in; write denied |
| `consents` | `{consentId}` (UUID) | `id`, `userId`, `scopes[]`, `purpose`, `dataTypes[]`, `fiTypes[]`, `validFrom`, `validTo`, `status`, `lang`, `helperId`, `withdrawnAt`, `createdAt` | Read own (`userId == uid`) or `officer\|admin`; write denied |
| `profiles` | `{profileId}` (UUID) | `id`, `userId`, `consentId`, `personaRef`, `score`, `band`, `reasons[]`, `subScores[]`, `dataSufficient`, `sourcesUsed[]`, `degraded`, `synthetic`, `expiresAt`, `builtAt` | Read own or `officer\|admin`; write denied (deleted on withdrawal) |
| `cases` | `{caseId}` (UUID) | `id`, `userId`, `maskedUserRef` (denormalized), `consentId`, `profileId`, `personaRef`, `lang`, `status`, `userQuery`, `helperId`, `assistedMode`, `explanation`, `aiTier`, `confidence`, `needsHuman`, `escalationReason`, `timeline[]`, `slaDueAt`, `slaBreached`, `createdAt`, `updatedAt` | Read own or `officer\|admin`; write denied |
| `referrals` | `{referralId}` (UUID) | `id`, `caseId`, `userId` (denormalized), `lenderRef`, `externalRef`, `status`, `officerId`, `reason`, `decidedAt`, `createdAt` | Read own or `officer\|admin`; write denied |
| `officer_actions` | `{actionId}` (UUID) | `id`, `caseId`, `referralId`, `officerId`, `decision`, `reason`, `createdAt` | Read `officer\|admin`; write denied |
| `audit_log` | `{eventId}` (UUID) | `id`, `ts`, `actorType`, `actorRef` (masked), `actorRefLower`, `role`, `action`, `caseId`, `modelTier`, `confidence`, `inputHash`, `outputSummary`, `metadata` | Read `admin` only; **all client create/update/delete denied** |
| `idempotency_keys` | `{sha256Key}` | `key`, `route`, `responseHash`, `statusCode`, `responseBody`, `createdAt` | Server-only (`read, write: if false`) |
| `rate_limits` | `{sanitizedBucketKey}` | `bucketKey`, `count`, `windowStart`, `updatedAt` | Server-only (`read, write: if false`) |

---

## 4. Quick Start

### Prerequisites
- **Node.js `>= 20.x` LTS** (CI verifies Node 20 & Node 22)
- **Java JDK `>= 17`** (for local Firebase Auth + Firestore Emulators)
- **Firebase CLI** (`npm i -g firebase-tools`)

### Option A — One-Click Windows Launcher (`run.bat`)
```bat
run.bat
```
`run.bat` verifies Node/Java/Firebase CLI, installs dependencies if needed, creates `.env.local` in emulator mode if absent, boots Firebase Emulators (`9099` / `8080` / `4000`), runs `npm run seed:test`, and starts `npm run dev`.

### Option B — Manual Local Emulator Commands
```bash
npm install
cp .env.example .env.local
```
Set emulator flags in `.env.local`:
```env
APP_ENV=development
USE_FIREBASE_EMULATOR=true
NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true
FIREBASE_PROJECT_ID=ai-for-bharat-8dee3
NEXT_PUBLIC_FIREBASE_PROJECT_ID=ai-for-bharat-8dee3
NEXT_PUBLIC_FIREBASE_API_KEY=emulator-local-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=ai-for-bharat-8dee3.firebaseapp.com
NEXT_PUBLIC_FIREBASE_APP_ID=1:641959013915:web:emulator
```
Start Emulators, seed local emulator test fixtures, and launch Next.js:
```bash
# Terminal 1
npm run emulators:start

# Terminal 2
npm run seed:test
npm run dev
```
Or run both together:
```bash
npm run dev:all
```
Open [http://localhost:3000](http://localhost:3000) (Landing), [http://localhost:3000/login](http://localhost:3000/login) (Borrower), [http://localhost:3000/officer/login](http://localhost:3000/officer/login) (Officer/Admin), and [http://127.0.0.1:4000](http://127.0.0.1:4000) (Firebase Emulator UI).

---

## 5. Environment Variables Reference (`.env.example`)

| Variable | Scope | Default / Example | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Client | `AIzaSy...` | Firebase Web App API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Client | `ai-for-bharat-8dee3.firebaseapp.com` | Firebase Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Client | `ai-for-bharat-8dee3` | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Client (Opt) | `ai-for-bharat-8dee3.firebasestorage.app` | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Client (Opt) | `641959013915` | Messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Client | `1:641959013915:web:...` | Firebase Web App ID |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Client (Opt) | `G-...` | Analytics measurement ID |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATOR` | Client | `false` (`true` locally) | Connects client SDK to Auth/Firestore emulators |
| `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` | Client | `127.0.0.1:9099` | Client Auth emulator `host:port` |
| `NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST` | Client | `127.0.0.1:8080` | Client Firestore emulator `host:port` |
| `FIREBASE_PROJECT_ID` | Server | `ai-for-bharat-8dee3` | Server Firebase project ID |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Server (Live) | `./service-account.json` | Path to Admin SDK JSON (gitignored) |
| `FIREBASE_ADMIN_PROJECT_ID` | Server (Live alt) | `ai-for-bharat-8dee3` | Admin SDK project ID |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Server (Live alt) | `firebase-adminsdk-...@...` | Admin SDK service account email |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Server (Live alt) | `"-----BEGIN PRIVATE KEY-----\n..."` | Admin SDK PEM private key (escaped `\n`) |
| `USE_FIREBASE_EMULATOR` | Server | `false` (`true` locally) | Configures Admin SDK for local emulators |
| `FIREBASE_AUTH_EMULATOR_HOST` | Server | `127.0.0.1:9099` | Admin Auth emulator host |
| `FIRESTORE_EMULATOR_HOST` | Server | `127.0.0.1:8080` | Admin Firestore emulator host |
| `GROQ_API_KEY` | Server | — | Groq Llama + Whisper STT API key |
| `NVIDIA_API_KEY` | Server | — | NVIDIA NIM fallback LLM key |
| `APP_ENV` | Server | `development` | `development` \| `test` \| `ci` \| `production` |
| `AI_TIMEOUT_MS` | Server | `8000` | Upstream LLM/STT timeout (ms) |
| `AI_DAILY_CALL_CAP` | Server | `2000` | Daily AI call cap before template fallback |
| `AI_CONFIDENCE_THRESHOLD` | Server | `0.70` | Auto-escalation threshold (`NEEDS_OFFICER`) |
| `RATE_LIMIT_PER_MIN` | Server | `30` | Sliding-window request limit per IP & user |
| `SIMULATE_GROQ_FAIL` / `SIMULATE_NVIDIA_FAIL` | Server | `false` | Failure-drill simulation toggles |
| `OFFICER_SLA_HOURS` | Server | `24` | Case review SLA window (hours) |
| `UPSTASH_REDIS_REST_URL` | Server (Opt) | `https://...upstash.io` | Upstash Redis REST URL (`KV_REST_API_URL` also accepted) |
| `UPSTASH_REDIS_REST_TOKEN` | Server (Opt) | — | Upstash Redis REST token (`KV_REST_API_TOKEN` also accepted) |
| `CACHE_ENABLED` | Server (Opt) | `true` | Enable/disable server response & query cache |
| `CACHE_DEFAULT_TTL_SECONDS` | Server (Opt) | `30` | Default cache TTL in seconds |

---

## 6. Staff Accounts & Access Provisioning

Demo mode and hardcoded staff logins are completely removed. Staff accounts (`officer` and `admin`) cannot be created via public self-signup and are provisioned exclusively by an administrator using Firebase Admin SDK:

```bash
# Provision a new live staff account (generates a 24-char cryptographic password)
npm run create-staff -- --email officer@your-org.com --role officer --name "Credit Officer"
npm run create-staff -- --email admin@your-org.com --role admin --name "Compliance Admin"

# Rotate a staff password and revoke existing refresh tokens
npm run create-staff -- --email officer@your-org.com --role officer --name "Credit Officer" --rotate
```

Notes:
- `scripts/create-staff.ts` sets `emailVerified: true`, assigns the Firebase Auth custom `role` claim, creates/updates `users/{uid}`, and writes a masked audit entry to `audit_log`.
- Staff endpoints enforce `email_verified === true`, explicit `role` custom claim (`officer` / `admin`), per-IP/user rate limits (`rate_limits`), and a 12-hour `auth_time` freshness check on admin-only mutations.
- Assign or change an existing user's role with `npm run set-role -- --email <user-email> --role <user|officer|admin>`.
- For local **emulator-only** E2E testing, run `npm run seed:test` (uses neutral `@example.test` accounts from `tests/fixtures/emulator-seed.ts` and refuses to run outside `127.0.0.1`/`localhost`). For live environments, `npm run seed:prod` seeds only CSC reference helpers (`helpers`) with zero user accounts.

---

## 7. Scripts Reference (`package.json`)

| Script | Description |
|---|---|
| `npm run dev` | Start Next.js development server (`http://localhost:3000`) |
| `npm run build` / `npm run start` | Build and serve production Next.js app |
| `npm run emulators:start` | Start Firebase Auth (`9099`), Firestore (`8080`), and UI (`4000`) emulators |
| `npm run seed:prod` | Seed non-PII CSC reference helpers (`helpers`) into Firestore (zero fake users) |
| `npm run seed:test` / `npm run seed:reset` | Emulator-only test fixtures (`@example.test`) for Auth + Firestore |
| `npm run dev:all` | Start Firebase Emulators + Next.js dev server concurrently |
| `npm run create-staff` | Provision or rotate verified `officer`/`admin` accounts (`scripts/create-staff.ts`) |
| `npm run set-role` | Assign Firebase custom `role` claim & update `users/{uid}` |
| `npm run lint` / `npm run typecheck` | Run ESLint and strict TypeScript checks |
| `npm run test` | Run Vitest unit & integration suite |
| `npm run test:rules` | Run `@firebase/rules-unit-testing` security rules suite (in emulator) |
| `npm run test:e2e` | Run Playwright mobile-chromium E2E suite |

---

## 8. Migration from Legacy Postgres (`scripts/migrate-from-postgres.ts`)

```bash
# Dry-run inspection
npx tsx scripts/migrate-from-postgres.ts --dry-run

# Import exported JSON dump into Firestore (emulator or live)
npx tsx scripts/migrate-from-postgres.ts --input path/to/postgres-export.json
```

---

## 9. Deployment on Vercel

1. Import `shubhranshumohanty2005-art/AI-for-Bharat` in **Vercel** (Framework Preset: **Next.js**, Production Branch: `main`).
2. Add all `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_PROJECT_ID`, `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `GROQ_API_KEY`, and `NVIDIA_API_KEY` environment variables in Vercel Project Settings, with:
   - `APP_ENV=production`
   - `USE_FIREBASE_EMULATOR=false`
   - `NEXT_PUBLIC_USE_FIREBASE_EMULATOR=false`
3. In **Firebase Console (`ai-for-bharat-8dee3`)**:
   - **Authentication → Sign-in method:** Ensure **Email/Password** and **Google** providers are enabled.
   - **Authentication → Settings → Authorized domains:** Add `localhost`, `ai-for-bharat-8dee3.firebaseapp.com`, `ai-for-bharat-8dee3.web.app`, `ai-for-bharat-two.vercel.app`, and any team preview domains (`*-<team>.vercel.app`).
4. Deploy Firestore rules and indexes: `firebase deploy --only firestore --project ai-for-bharat-8dee3` (or run the manual `Deploy Firestore Rules & Indexes` GitHub Action).
5. Verify deployment health at `GET https://<your-vercel-domain>/api/health`.

### Google Sign-In Setup (Firebase + Google Cloud Console)

1. **Firebase Console Providers:** Open [Authentication → Sign-in method](https://console.firebase.google.com/project/ai-for-bharat-8dee3/authentication/providers), enable **Google**, set a Project support email, and save.
2. **Authorized Domains:** Under Authentication → Settings → Authorized domains, verify `localhost`, `ai-for-bharat-8dee3.firebaseapp.com`, `ai-for-bharat-8dee3.web.app`, and `ai-for-bharat-two.vercel.app` are present. Note that Vercel preview URLs must be added individually.
3. **Google Cloud OAuth Client & Consent Screen:** In Google Cloud Console → APIs & Services → Credentials → *Web client (auto created by Google Service)*:
   - **Authorized JavaScript origins:** `http://localhost:3000`, `https://ai-for-bharat-two.vercel.app`, `https://ai-for-bharat-8dee3.firebaseapp.com`.
   - **Authorized redirect URIs:** `https://ai-for-bharat-8dee3.firebaseapp.com/__/auth/handler`.
   - Configure the **OAuth consent screen** (app name, support email, authorized domains `vercel.app` & `firebaseapp.com`), and set publishing status to **In production** (or add test accounts under Test Users).
4. **Popup-First + Same-Origin Rewrite Support:** CreditSetu uses `signInWithPopup` as the primary Google OAuth flow (best immunity against third-party storage partitioning on Safari/Chrome) with automatic `signInWithRedirect` fallback. `next.config.ts` also rewrites `/__/auth/:path*` → `https://ai-for-bharat-8dee3.firebaseapp.com/__/auth/:path*` so switching `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` to a custom domain works without extra server proxies.

---

## 10. Troubleshooting Login in Production

| Symptom | Cause | Exact Fix |
|---|---|---|
| `ERR_CONNECTION_REFUSED` to `127.0.0.1:9099` / `emulator/auth/handler` | `NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true` or emulator host var leaked into a Vercel build | Remove all emulator flags/hosts from Vercel Project Settings → Environment Variables (`Production` & `Preview`), keep `scripts/check-prod-env.mjs` (`prebuild`) enabled, and **Redeploy with "Use existing Build Cache" unchecked** (`vercel --prod --force`) so `NEXT_PUBLIC_*` values are re-inlined |
| `auth/unauthorized-domain` on Google or redirect login | Deployment or preview hostname not listed in Firebase Authorized domains | Add the exact hostname (`ai-for-bharat-two.vercel.app`, any `*-<team>.vercel.app` preview URL, `ai-for-bharat-8dee3.firebaseapp.com`, `localhost`) in Firebase Console → Authentication → Settings → Authorized domains |
| `redirect_uri_mismatch` during Google OAuth | Firebase auth handler callback URI missing on Google Cloud Web OAuth Client | Add `https://ai-for-bharat-8dee3.firebaseapp.com/__/auth/handler` to Authorized redirect URIs and `https://ai-for-bharat-two.vercel.app`, `https://ai-for-bharat-8dee3.firebaseapp.com`, `http://localhost:3000` to Authorized JavaScript origins in Google Cloud Console → APIs & Services → Credentials |
| `PASSWORD_LOGIN_DISABLED` on live sign-in | Email/Password provider disabled in Firebase Console | Enable **Email/Password** in Firebase Console → Authentication → Sign-in method |
| `auth/operation-not-allowed` on Google login | Google provider disabled in Firebase Auth | Enable **Google** with a support email in Firebase Console → Authentication → Sign-in method |
| Popup blocked on mobile / strict browser | Browser blocked `signInWithPopup` | CreditSetu automatically falls back to `signInWithRedirect`; ensure first-party storage is enabled and `/__/auth/:path*` rewrite in `next.config.ts` matches `firebaseapp.com` |
| `Access blocked: app not verified` / `403 access_denied` on Google | OAuth consent screen in **Testing** mode without user email listed | Publish OAuth consent screen to **In production** or add tester Gmail addresses under Google Cloud Console → Google Auth Platform / OAuth consent screen → **Test users** |
| Invalid private key newlines / `500` on `/api/health` (`auth.ok: false`) | `FIREBASE_ADMIN_PRIVATE_KEY` copied with escaped/mangled quotes or missing newlines | Paste raw key with literal `\n` (or real multiline value) without extra outer quotes, or pass base64-encoded service account JSON in `FIREBASE_SERVICE_ACCOUNT_BASE64`; check `GET /api/health` `missingEnv` |
| `401 errors.firebase_not_configured` | Missing Admin credentials locally or in production | Set `USE_FIREBASE_EMULATOR=true` locally in `.env.local` (non-Vercel dev), or configure `FIREBASE_SERVICE_ACCOUNT_PATH` / `FIREBASE_ADMIN_*` |
| `403 FORBIDDEN` right after `set-role` | Client holds stale ID token | Sign out and sign back in or call `getIdToken(true)` |
| `FAILED_PRECONDITION: index required` in Cloud Firestore | Composite indexes not deployed or still building | Run `firebase deploy --only firestore:indexes --project ai-for-bharat-8dee3` and wait ~1–2 min for index build completion |
| Stale dashboard or officer queue data after a write | Multi-instance memory cache TTL (20–30s) or SWR client cache | Mutations call `cache.del`/`invalidateTag` on the active instance; enable Upstash Redis (`UPSTASH_REDIS_REST_*`) for cross-instance invalidation, or click Refresh / focus window for SWR revalidation |
| `cache.driver: "memory"` when Redis was expected | `UPSTASH_REDIS_REST_URL`/`TOKEN` missing, `CACHE_ENABLED=false`, or Redis circuit breaker tripped | Check Vercel Production env vars, inspect `GET /api/health` `cache` status, and confirm Upstash database is reachable within 250ms |
| Windows `ERR_DLOPEN_FAILED` on Rollup | Windows Application Control blocks native `.node` addon | Handled automatically via `@rollup/wasm-node` override in `package.json` |

---

## 11. Roadmap

- [x] Google OAuth sign-in (`Continue with Google` / `Sign up with Google`) across borrower & staff portals
- [ ] Email verification enforcement toggle for production borrowers
- [ ] Scheduled Firestore backup/export automation
- [ ] Expanded WCAG & multilingual i18n coverage audit

---

## Credits & License

- **Upstream Inspiration:** Based on [`abhishek-deals/CREDITSETU`](https://github.com/abhishek-deals/CREDITSETU) (original synthetic credit-inclusion prototype with Neon Postgres & Drizzle ORM).
- **License:** Released under the [MIT License](./LICENSE) — Copyright © 2026 Shubhranshu Mohanty.
