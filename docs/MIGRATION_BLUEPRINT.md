# Firebase Migration Blueprint (`docs/MIGRATION_BLUEPRINT.md`)

**Status:** FROZEN (Phase 2 Blueprint)  
**Branch:** `feature/firebase-migration`

## 1. Executive Audit Synthesis (Phase 1)
- **App:** `creditsetu-lite` — Next.js 15 App Router monolith (React 19, TypeScript 5.7, Tailwind CSS 3.4, Vitest, Playwright).
- **Previous DB:** Neon Serverless PostgreSQL + Drizzle ORM (`10` tables in `db/schema.ts`), plus `MemoryStoreState` fallback in `lib/db/store.ts`. Client offline queue uses `idb` IndexedDB (`creditsetu-offline-v1`) and stays intact.
- **Previous Auth:** Dual-mode: partial Firebase Auth on `/officer/*` + fake `DEMO_MODE` (`x-demo-user`/`x-demo-role` headers, `creditsetu_demo_session` cookie, hardcoded OTP `123456` on `/login`, client-only `/register`).
- **Third-party integrations kept untouched:** Groq (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `whisper-large-v3-turbo`), NVIDIA NIM (`nvidia/llama-3.1-nemotron-70b-instruct`), browser SpeechSynthesis/SpeechRecognition, deterministic AA/Bureau/Scheme connectors (`lib/connectors/*`, `lib/scoring/engine.ts`), and `idb` offline queue.

## 2. Entity & Auth Migration Maps
- **Database:** See `docs/firestore-schema.md` for the 10-table → 10-collection map, denormalization (`cases.maskedUserRef`, `referrals.userId`, `audit_log.actorRefLower`), composite indexes, and `firestore.rules`.
- **Auth:** See `docs/auth-contract.md` for Firebase Auth client/server ID token verification, `role` custom claim (`user | officer | admin`), `users/{uid}` profile creation via `/api/auth/profile`, and removal of `DEMO_MODE` bypasses.
- **Env:** See `docs/env-contract.md` for fixed emulator ports (`Auth: 9099`, `Firestore: 8080`, `UI: 4000`) and env keys.

## 3. File-Ownership Matrix (Phase 3 Parallel Tracks)

| Track | Branch | Owned Files (Strictly Separated) |
|---|---|---|
| **Track 1: Firebase Infra & Emulators** | `track/infra` | `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `package.json` (root emulator/dev scripts), `tests/rules/firestore.rules.test.ts` |
| **Track 2: Backend Data Layer (Firestore)** | `track/backend-data` | `lib/firebase/admin.ts`, `lib/db/store.ts`, `lib/db/firestore.ts`, `lib/db/seed-data.ts`, `lib/api/engines.ts` (minor cleanup if needed); removes `drizzle.config.ts`, `db/schema.ts`, `db/migrations/`, `lib/db/client.ts` |
| **Track 3: Backend Auth & Roles** | `track/backend-auth` | `lib/auth/session.ts`, `lib/api/middleware.ts`, `app/api/auth/profile/route.ts`, `app/api/admin/overview/route.ts`, `app/api/health/route.ts`, `scripts/set-role.ts` |
| **Track 4: Frontend Auth** | `track/frontend-auth` | `lib/firebase/client.ts`, `components/auth/AuthProvider.tsx`, `app/layout.tsx`, `app/login/page.tsx`, `app/register/page.tsx`, `app/officer/_lib/auth.ts`, `app/officer/_components/OfficerLoginCard.tsx`, `app/officer/_components/OfficerShell.tsx`, `components/user/WelcomeScreen.tsx`, `lib/api/borrowerSession.ts` |
| **Track 5: Frontend Data Wiring** | `track/frontend-data` | `lib/api/userClient.ts`, `components/dashboard/BorrowerContext.tsx`, `components/dashboard/DashboardShell.tsx`, `app/dashboard/**`, `app/officer/_lib/api.ts`, `app/officer/dashboard/page.tsx`, `app/officer/queue/page.tsx`, `app/officer/cases/[id]/page.tsx`, `app/officer/audit/page.tsx`, `app/admin/dashboard/page.tsx`, `components/user/UserJourneyApp.tsx`, `lib/offline/useSyncStatus.ts` (removes `app/officer/_lib/mockFallback.ts`) |
| **Track 6: Seed, Migration & Test Data** | `track/seed` | `scripts/seed.ts`, `scripts/migrate-from-postgres.ts`, `db/seed.ts` (replaced/redirected or removed in favor of `scripts/seed.ts`) |
| **Track 7: Tests, Docs & Config** | `track/tests-docs` | `.env.example`, `.gitignore`, `next.config.ts`, `README.md`, `playwright.config.ts`, `.github/workflows/ci.yml`, `tests/unit/**`, `tests/e2e/**` |
