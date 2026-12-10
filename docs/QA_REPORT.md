# CreditSetu Lite — Phase 2 Integration & QA Report (`QA_REPORT.md`)

**Date**: 2026-12-10  
**Branch**: `main`  
**Mode Verified**: `DEMO_MODE=true` (in-memory store + deterministic scoring/connectors + tiered AI router fallback)

---

## 1. Phase 2 Wiring Summary

1. **Backend Engine Integration (`lib/api/engines.ts`, `app/api/health/route.ts`, `app/api/profile/build/route.ts`, `app/api/explain/route.ts`)**:
   - Replaced all standalone engine shims with real calls to `data/personas.ts`, `lib/scoring/engine.ts` (`computeCashflowProfile`), `lib/connectors/registry.ts` (`upi`, `bureau`, `scheme` connectors via `runConnectorWithRetry`), and `lib/ai/router.ts` (`explainScore`, `transcribeAudio`, `getAiHealthState`).
   - Wired `GET /api/health` directly to `getAiHealthState()` and `checkStoreHealth()`.
   - Wired `POST /api/explain` to read `?simulate=` query param or body `simulate`, enforce `confidence < AI_CONFIDENCE_THRESHOLD || needs_human || !profile.dataSufficient` escalation (`NEEDS_OFFICER` + `LOW_CONFIDENCE_ESCALATION`), and write `GUARDRAIL_BLOCK` and `DAILY_AI_CAP_REACHED` audit events.
   - Wired `POST /api/profile/build` to pass `consentId` to `upiConnector.createConsentArtefact`, enforce consented-source data minimization, and log `CONNECTOR_CALL` + `PROFILE_BUILT`.

2. **User UI Integration & Mock Removal (`components/user/**`, `app/(user)/**`, `lib/api/userClient.ts`, `lib/i18n/ui.ts`, `data/personaSummaries.ts`)**:
   - Deleted `components/mocks/` completely (`i18n.ts`, `personas.ts`, `speech.ts`, `sync.ts`, `user-client.ts`).
   - Wired all user screens to real `@/lib/i18n`, `@/lib/voice/speech`, `@/lib/offline/useSyncStatus` (IndexedDB `creditsetu-offline-v1`), service worker registration (`/sw.js`), and `realUserClient` (`/api/*`).
   - Exposed all 8 synthetic personas from `data/personas.ts` (including `inconsistent-data` for F5) plus a Dev Failure Simulation selector (`none | groq_fail | nvidia_fail | both_fail`).
   - Fixed offline simulation vs `useSyncStatus` auto-flush race (`autoFlush: false` when `offlineSimulated` is active) and `handleStartFresh` user session reset.

3. **Officer Console Alignment (`app/officer/_lib/auth.ts`, `app/officer/_lib/api.ts`)**:
   - Aligned `DEMO_OFFICER_SESSION` (`officer-demo-1`) and `DEMO_ADMIN_SESSION` (`admin-demo-1`) and credential login mapping with seeded principals in `lib/db/seed-data.ts`.
   - Restricted `shouldUseMockFallback` in `app/officer/_lib/api.ts` to `405`/`501` only so live `404` / `401` / `403` / `409` responses from backend API routes surface directly.

---

## 2. Verification Matrix

| Check | Command | Result |
| :--- | :--- | :--- |
| TypeScript Strict Check | `npm run typecheck` (`tsc --noEmit`) | **PASS** — 0 errors |
| ESLint | `npm run lint` (`next lint`) | **PASS** — 0 errors (3 pre-existing unused `eslint-disable` warnings in `lib/db/client.ts`, `lib/db/store.ts`) |
| Unit & Integration Suite | `npx vitest run --fileParallelism=false` | **PASS** — 9 files, 94/94 tests passed |
| Production Build | `DEMO_MODE=true npm run build` | **PASS** — 20/20 pages built & optimized |
| E2E Smoke Suite | `npx playwright test` (`mobile-chromium`, `workers: 1`, `--disable-gpu`) | **PASS** — 3/3 tests passed (`1.0m`) |

### Unit & Integration Breakdown (`94` Tests)
- `tests/unit/connectors.test.ts`: 9 passed
- `tests/unit/ui-a11y.test.ts`: 11 passed (against real `lib/i18n`, `lib/scoring/engine`, `lib/ai/templates`, `data/personas`, zero `components/mocks`)
- `tests/unit/scoring.test.ts`: 15 passed
- `tests/unit/ai.test.ts`: 15 passed
- `tests/unit/i18n.test.ts`: 7 passed
- `tests/unit/officer.test.ts`: 17 passed
- `tests/unit/offline.test.ts`: 6 passed
- `tests/unit/backend.test.ts`: 8 passed
- `tests/unit/security-and-drills.test.ts`: 6 passed (F1–F10 drills + RBAC/IDOR + rate-limit 429 + security headers + secret scan)

### Playwright E2E Breakdown (`3` Specs on `next start`)
1. `3 personas x 3 languages (en, hi, or) + F5 insufficient data + assisted mode + withdraw consent` (`22.2s`) — verified `veg-vendor` (`en`, assisted mode `CSC-OD-104`, withdraw consent modal), `shg-member` (`hi`, full referral submission to Timeline), and `inconsistent-data` (`or`, `both_fail`, `ଅପର୍ଯ୍ୟାପ୍ତ ତଥ୍ୟ` + officer review notice).
2. `offline-then-online referral sync simulation` (`4.3s`) — verified `Test Offline` -> `"Saved on phone, will send when network returns"` -> `Go Online` -> IndexedDB flush -> `"Application Status Timeline"`.
3. `officer queue approve & reject with >= 15 char reason + admin audit view` (`7.4s`) — verified Demo Officer login, `< 15` char validation guard, `Approve` (`33333333-3333-4333-8333-333333333302`), `Reject` on SLA-overdue case (`33333333-3333-4333-8333-333333333306`), and switch to Demo Admin `/officer/audit`.

---

## 3. Production Route Bundle Sizes (`next build`)

Shared First Load JS across all routes: `103 kB`.

| Route | Route Size | First Load JS | Budget (`<= 150 KB`) |
| :--- | :--- | :--- | :--- |
| `/` | `15 kB` | `162 kB` | `+12 kB` over 150 KB target |
| `/timeline` | `989 B` | `148 kB` | PASS |
| `/officer` | `3.46 kB` | `139 kB` | PASS |
| `/officer/audit` | `3.93 kB` | `139 kB` | PASS |
| `/officer/cases/[id]` | `7.48 kB` | `143 kB` | PASS |
| `/api/*` (14 routes) | `157 B` | `103 kB` | Server-only Node runtime |

---

## 4. Security Audit Summary

- **Secret Scan**: 0 leaked API keys or private keys (`gsk_*`, `nvapi-*`, `AIzaSy*`, `PRIVATE KEY`) across `app/`, `components/`, `lib/`, `data/`, `public/`.
- **RBAC & IDOR**: Verified `403 FORBIDDEN` when `user` accesses `/api/officer/queue` or `/api/admin/audit`, when `user` spoofs `x-demo-role: officer`, when `user-demo-1` accesses `user-demo-2`'s `/api/cases/[id]`, and when `admin` attempts `POST /api/officer/decision`.
- **Rate Limiting**: Verified sliding-window rate limiter returns `429 RATE_LIMITED` and appends `RATE_LIMITED` audit event.
- **Security Headers (`next.config.ts`)**: Verified `poweredByHeader: false`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, and strict `Content-Security-Policy` (`frame-ancestors 'none'`).
- **Audit Log Immutability & PII Masking**: Verified `lib/audit/logger.ts` exposes no update/delete methods, DB migration trigger `prevent_audit_log_mutation()` blocks updates/deletes on `audit_log`, and PII (`phone`, `email`, `PAN`, `Aadhaar`) is masked/redacted before AI prompts and audit writes.

---

## 5. Known Limitations & Notes

1. **`/` First Load JS (`162 kB`)**: Exceeds the `150 kB` target by `12 kB` because Next.js 15 + React 19 shared runtime is `103 kB` and `/` statically bundles all 5 guided steps (`WelcomeScreen`, `ConsentScreen`, `SayItScreen`, `CheckItScreen`, `ResultScreen`), 3 language dictionaries, and `idb`. Splitting downstream steps with `next/dynamic` can bring `/` under `150 kB` in a follow-up if required.
2. **Live External Integrations**: Verification ran in `DEMO_MODE=true` without live `DATABASE_URL`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, or Firebase Auth credentials; live provider HTTP paths were verified with mocked `fetch` responses.
3. **Browser Speech APIs**: Headless Chromium lacks live microphone audio hardware; F6 fallback and server `/api/transcribe` fallback paths were verified, while live `SpeechRecognition` / `SpeechSynthesis` audio playback depends on end-user browser support.
