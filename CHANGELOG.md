# Changelog

All notable changes to **CreditSetu Lite** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.4.4] - 2026-12-12

### Fixed

- **Invisible label on hover** for "Open Full Queue" (`/officer/dashboard`) and "Sign Out & Switch to Admin" (`/admin/dashboard`): in dark mode the unqualified `hover:bg-brand-blue-dark` overrode the amber background while text stayed navy (`rgb(7,29,64)` on `rgb(7,29,64)`, 1.00:1). Both now use `dark:hover:bg-brand-saffron-dark` / `dark:focus-visible:` variants (navy on amber-dark, 5.24:1) with no layout shift.
- **Low-contrast "Illustrative Readiness (Not CIBIL)" badge** in dark mode: the shared `--color-brand-saffron-light` token flips to dark brown in dark mode. The badge pill now uses a scoped fixed cream text + amber-300 shield on a `bg-black/25` pill (≥7.1:1 text / ≥5.48:1 icon at every gradient stop, both themes); the shared token is unchanged.

## [1.4.3] - 2026-12-12

### Fixed

- **Score gauge geometry:** replaced all ad-hoc gauges with a correct shared semicircle (`viewBox="0 0 200 120"`, radius 80, stroke 16, both ends on the y=100 baseline); fixed clipped round caps, the round-cap dot rendered at score 0 (now no progress arc at 0, full coverage at 100), unclear 78/100 fill (now exactly 78% via `pathLength="100"` + `stroke-dasharray="{score} 100"`), and label overlap in Hindi/Odia.
- **Wrong "CIBIL Score" label:** every gauge label now comes from the trilingual i18n `notCibilScore` key ("Not a real CIBIL score" en/hi/or) and never implies a real CIBIL score.
- **Accessibility test:** corrected the ResultScreen a11y unit test root cause (`role="progressbar"` → `role="meter"` query for the score gauge).
- **Skeleton Playwright selectors:** repointed skeleton tests at stable `data-testid` attributes (`skeleton-block`/`skeleton-circle`/`skeleton-chart`) instead of nonexistent `skeleton-form`/`skeleton-grid` classes; fixed the typecheck errors that broke CI on main.
- **Failing CI on main / Release workflow:** `main` at `a4ed05b` failed typecheck, which also failed Release v1.4.1/v1.4.2. The Release workflow is now idempotent (`permissions: contents: write`, per-tag concurrency, verify-then-publish, `gh release view` → create or upload `--clobber`). See `docs/ci-failure-analysis-2026-12-12.md`.

### Changed

- **Single `ScoreGauge` component** (`role="meter"`, translated `aria-valuetext`, CSS-variable fill tokens for light/dark WCAG AA, matching skeleton with identical dimensions, `prefers-reduced-motion` safe) used on landing, register/login hero, dashboard, credit-profile, assessment, result screen, and officer case view. `SkeletonChart` ring variant reuses the same semicircle geometry.
- **Dependencies:** `lucide-react` 0.475.0 → 1.89.0 (all 97 imported icons verified present); `actions/dependency-review-action` 4 → 5.

### Note

- v1.4.2 did not include the gauge fix (its tag points at the v1.4.1 commit) and is superseded by v1.4.3.

## [1.4.0] - 2026-12-12

### Added

- **Skeleton loading kit:** 8 reusable skeleton components (`Skeleton`, `SkeletonText`, `SkeletonCircle`, `SkeletonCard`, `SkeletonTable`, `SkeletonChart`, `SkeletonList`, `SkeletonGroup`) with `transform`/`opacity`-only shimmer animation, `prefers-reduced-motion` frozen static placeholder, fixed dimensions keeping CLS < 0.05, design-token colours (light/dark support), and trilingual “Loading…” label (English/Hindi/Odia). Shown on first SWR `isLoad` only, with ~10 s timeout fallback to error state with Retry button.
- **Route-level loading skeletons:** `app/admin/loading.tsx`, `app/dashboard/loading.tsx`, `app/officer/loading.tsx` — all using the new skeleton kit with translated loading text and timeout fallback.
- **Security: postcss XSS fix:** bumped `postcss` from `^8.5.1` to `^8.5.10`, fixing `GHSA-qx2v-qp2m-jg93` / `CVE-2026-41305` (unexpected `</style>` in CSS stringify output).
- **Security: uuid buffer-bounds fix:** added `"resolutions": { "uuid": "^11.1.1" }` to `package.json`, fixing `GHSA-w5hq-g745-h8pq` / `CVE-2026-41907` (missing buffer bounds check in `v3`/``v5`/`v6` API methods).
- **Triage:** comprehensive PR and issue re-audit (34 PRs: 18 merged, 16 closed with reason + dependabot ignore rules; 28 issues: 7 closed, 19 open with decisions); updated `docs/triage-2026-12-12.md`.

### Changed

- **Dependencies:** `postcss` `^8.5.1` → `^8.5.10`, `resolutions` entry added for `uuid` `^11.1.1`.
- **Skeleton kit:** `components/ui/skeleton/` — 8 new component files + `index.ts` export, CSS rules in `app/globals.css` with `prefers-reduced-motion` media query, only `transform`/`opacity` keyframes, no `backdrop-filter` or heavy blur.

### Fixed

- **PostCSS XSS:** CVE-2026-41305 Mitigated by postcss `^8.5.10` upgrade.
- **uuid buffer-bounds:** CVE-2026-41907 Mitigated by resolutions override to `^11.1.1`.

## [Unreleased]

- Scheduled Firestore automated backup/export pipeline.

## [1.3.1] - 2026-12-12

### Fixed

- **Slow responses and UI lag after the Redis rollout:** authenticated API ~108 ms down to ~9–12 ms in the emulator; production `/api/health` warm median TTFB 633.65 ms -> 131.68 ms (p95 1002.92 ms -> 142.02 ms) after pinning functions to `bom1` (Mumbai) and fixing the Redis cascade.
- **`/` CLS 0.029 -> 0.002, TBT 40 ms -> 10 ms, main-thread 1,026 ms -> 637 ms** (Lighthouse mobile).

### Changed

- **Cache:** two-tier L1 (bounded in-memory LRU) + L2 (Upstash Redis) with circuit breaker and stale-while-revalidate, in-flight request coalescing, jittered TTLs via `crypto.randomInt`, single Redis round trip (pipeline/Lua), fail-open breaker with 0 ms penalty when open.
- **Auth/Firestore:** per-request Firestore transactions removed (`ensureUser` + 2x `consumeRateLimitBucket` per request eliminated); single ID-token verification; user/claims cached, rate limits use bounded in-memory sliding window on GETs/fallback.
- **Regions:** `vercel.json` pins functions to `bom1` (Firestore `asia-south1` / Mumbai); `x-vercel-id` now `bom1::bom1` (was `bom1::iad1`).
- **Health check:** cheap `GET /api/health` (no more `getAdminAuth().listUsers(1)` per probe); returns `cache { driver, ok, latencyMs, hitRatio, circuit }`.
- **i18n:** per-language bundles (`en` default sync, `hi`/`or` lazy) instead of monolithic `redesign.ts` on every route.
- **Firebase client:** lazy `firebase/auth` modules, `getRedirectResult` gated on redirect-storage hint, zero-SDK error module.
- **SWR:** tuned revalidate/focus behavior; service worker `RUNTIME_CACHE` capped, `/__/auth/*` excluded.

### Performance

| Area | BEFORE (v1.3.0) | AFTER (v1.3.1) |
|---|---|---|
| Emulator authenticated API median | ~108 ms | ~9–12 ms |
| Emulator authenticated API p95 | ~110 ms | ~11–16 ms |
| `/api/health` prod warm median TTFB | 633.65 ms | 131.68 ms |
| `/api/health` prod warm p95 TTFB | 1,002.92 ms | 142.02 ms |
| `/api/health` prod routing | `bom1 -> iad1` | `bom1 -> bom1` |
| Landing `/` warm TTFB median | 104.77 ms | 96.61 ms |
| Lighthouse `/` CLS | 0.029 | 0.002 |
| Lighthouse `/` TBT | 40 ms | 10 ms |
| Lighthouse `/` main-thread | 1,026 ms | 637 ms |
| Authenticated `/dashboard` LCP | 3,475 ms (unauth redirect) | 568 ms (auth, QA-4 Playwright) |
| Theme toggle | — | 13–33 ms |
| `/login` first-load JS | 184 kB | 136 kB |

## [1.3.0] - 2026-12-11

### Added

- **Dark Mode & Design Tokens (`light` / `dark` / `system`):** CSS custom property tokens across `:root` and `[data-theme="dark"]` (deep navy/slate surfaces with amber accents, WCAG AA-verified contrast `>= 4.5:1`), FOUC-free `<head>` initialization script (`THEME_INIT_SCRIPT`), `localStorage` + cookie sync, `prefers-color-scheme` listener, `<meta name="theme-color">` support, and accessible trilingual `ThemeToggle` across landing, auth, borrower, officer, and admin shells.
- **Officer & Admin Portal Sign-In on Landing Page:** Distinct Officer Portal (`/officer/login`, shield icon, amber accent) and Admin Portal (`/officer/login?role=admin` & `/admin/login`, key icon, navy accent) sign-in cards, role-aware CTA + Sign out for signed-in visitors with loading skeleton, and `?next=` redirect preservation on protected routes (`/dashboard/*`, `/officer/*`, `/admin/*`).
- **Redis / In-Memory Cache Layer (`lib/cache/index.ts`):** Unified `get` / `set` / `del` / `invalidateTag` / `invalidatePrefix` / `wrap` interface supporting Upstash Redis (`@upstash/redis`, `UPSTASH_REDIS_REST_*` / `KV_REST_API_*`) with bounded LRU in-memory fallback, `<= 250ms` timeout, and 30s fail-open circuit breaker.
- **SWR, HTTP Caching, Service Worker & Health Diagnostics:** SWR client hooks (`lib/hooks/useDashboardData.ts`), route-level `loading.tsx` / `error.tsx` boundaries, `Cache-Control: private, no-store` + `Vary: Authorization` on private routes, `GET /api/schemes` (`unstable_cache` + `s-maxage=300`), `public/sw.js` `creditsetu-v2` (cache-first static, SWR public GET, network-only private APIs, "New version available" `SwUpdateBanner`), `cache` status in `GET /api/health`, additional Firestore composite indexes, and `scripts/perf-check.mjs`.

### Changed

- Landing page no longer links directly to `/dashboard` for signed-out visitors; replaced with **Borrower Sign In** (`/login`) and **Create Account** (`/register`).
- Rate limiting (`consumeRateLimitBucket`) can use atomic Redis `INCR` + `PEXPIRE` counters when Upstash Redis is configured, falling back transparently to Firestore transactions.
- Removed unused static `firebase/firestore` client import (`getFirebaseDb` is now lazy) and dynamically loaded `firebase/auth` in `AuthProvider` + `LandingAssistantModal` on demand.

### Performance

- **First Load JS (Before `v1.2.0` -> After `v1.3.0`):**
  - `/login`: `227 kB` -> `184 kB` (`-43 kB`)
  - `/register`: `238 kB` -> `144 kB` (`-94 kB`)
  - `/dashboard`: `250 kB` -> `211 kB` (`-39 kB`)
  - `/officer/dashboard`: `235 kB` -> `194 kB` (`-41 kB`)
  - `/admin/dashboard`: `233 kB` -> `194 kB` (`-39 kB`)
  - `/`: `143 kB` -> `152 kB` (with theme system, SW banner, `next/font`, and auth-aware landing)
- **Lighthouse Mobile:** `/` (`100` Perf / `96` A11y / `96` BP), `/login` (`100` Perf / `100` A11y / `96` BP), `/dashboard` (`84` -> `99` Perf / `100` A11y / `96` BP).
- **Live Production TTFB (`scripts/perf-check.mjs`):** `/` `991.8ms` cold -> `335.9ms` warm; `/login` `552.9ms` cold -> `96.9ms` warm.

## [1.2.0] - 2026-12-11

### BREAKING CHANGES

- Demo logins (`@creditsetu.demo` accounts, Demo User tab, Quick Demo Officer/Admin buttons, `?tab=demo`, and `DEMO_MODE`) no longer exist anywhere in code, UI, docs, or live database. Staff (`officer` / `admin`) must be provisioned via `npm run create-staff` (or Firebase Admin SDK role claims).

### Removed

- Demo mode controls across `/login`, `/register`, `/officer/login`, `WelcomeScreen`, `LandingPage`, `DashboardShell`, `OfficerShell`, `ResultScreen`, and trilingual i18n copy (`en` / `hi` / `or`).
- Demo accounts and all 38 tied demo Firestore documents from the live Firebase project (`ai-for-bharat-8dee3`), plus `demoMode` from `/api/health`.

### Added

- `scripts/create-staff.ts` (`npm run create-staff`) with 24-character cryptographic password generation (`crypto.randomInt`), `emailVerified: true`, Firebase custom `role` claims, `--rotate` password rotation with `revokeRefreshTokens`, and masked `audit_log` events.
- Staff security hardening: server enforcement of `email_verified === true` and explicit `role` claim on staff endpoints, 12-hour `auth_time` freshness check (`REAUTH_REQUIRED`) on admin mutations, rate-limited `POST /api/auth/staff-event` audit logging (`STAFF_LOGIN`), and `tests/unit/no-demo-mode.test.ts` CI guard.
- Neutral emulator test fixtures under `tests/fixtures/emulator-seed.ts` (`@example.test`).

### Changed

- Split seeding into `npm run seed:prod` (CSC reference `helpers` only, zero user accounts) and `npm run seed:test` (emulator-only fixtures refusing to run outside `127.0.0.1` / `localhost`).

## [1.1.1] - 2026-12-10

### Fixed

- Production Firebase emulator leak that broke login, registration, and Google sign-in on Vercel (`ERR_CONNECTION_REFUSED` to `127.0.0.1:9099` when emulator env flags leaked into Vercel build/runtime).

### Added

- Production & Vercel emulator guards (`shouldUseClientEmulators()` in `lib/firebase/client.ts` and `isEmulatorMode()` / `isVercelRuntime()` in `lib/firebase/admin.ts` stripping `FIREBASE_AUTH_EMULATOR_HOST` and `FIRESTORE_EMULATOR_HOST`).
- Build-time `next.config.ts` `env` override forcing `NEXT_PUBLIC_USE_FIREBASE_EMULATOR="false"` and clearing emulator hosts on Vercel builds, plus `scripts/check-prod-env.mjs` `prebuild` sanitization guard.
- Detailed `/api/health` diagnostics (`ok`, `env`, `emulator`, `authDomain`, `projectId`, `commit`, `missingEnv`, `db.ok`, `auth.ok`).

## [1.1.0] - 2026-12-10

### Added

- End-to-end **Google Sign-In** (`GoogleAuthProvider`) on `/login`, `/register`, and `/officer/login` with trilingual UI (`en` / `hi` / `or`), `signInWithPopup` + `signInWithRedirect` / `getRedirectResult` fallback, and automatic `linkWithCredential` prompt on `auth/account-exists-with-different-credential`.
- Idempotent `POST /api/auth/profile` deriving UID/email/provider (`authProvider`, `providers[]`, `emailVerified`) strictly from verified ID tokens and forcing `role: "user"` server-side.
- Lightweight `CompleteProfileCard` onboarding step in `DashboardShell` prompting new Google borrowers for 10-digit mobile number, language, and category (`PATCH /api/auth/profile`).
- Strict `officer` / `admin` role enforcement for Google logins on `/officer/login` and updated CSP + `/__/auth/:path*` rewrites in `next.config.ts`.

## [1.0.0] - 2026-12-10

First stable release of **AI-for-Bharat / CreditSetu Lite** migrated end-to-end from Neon PostgreSQL / Drizzle ORM and `DEMO_MODE` bypasses to **Firebase Authentication** and **Cloud Firestore**.

### Added

- **Firebase Authentication (`firebase` v11 modular client + `firebase-admin` v13 server):**
  - Root `AuthProvider` (`components/auth/AuthProvider.tsx`) with `onAuthStateChanged`, `onIdTokenChanged`, `getIdToken`, password reset (`sendPasswordResetEmail`), and `GET/POST/PATCH /api/auth/profile`.
  - Custom `role` claim enforcement (`user | officer | admin`) on `/dashboard/*`, `/officer/*`, `/admin/*`, and all protected API routes.
  - CLI role management script (`scripts/set-role.ts` / `npm run set-role`) updating both Firebase Auth custom claims and `users/{uid}.role`.
- **Cloud Firestore Data Layer (`lib/firebase/admin.ts`, `lib/db/firestore.ts`, `lib/db/store.ts`):**
  - Complete persistence across 10 collections: `users`, `helpers`, `consents`, `profiles`, `cases`, `referrals`, `officer_actions`, `audit_log`, `idempotency_keys`, `rate_limits`.
  - Read-before-write Firestore transactions for consent creation, atomic consent withdrawal cascade, profile computation, referral submission, officer decisions, and rate-limit buckets.
  - Denormalized `cases.maskedUserRef`, `referrals.userId`, and `audit_log.actorRefLower` fields plus 7 composite indexes (`firestore.indexes.json`).
- **Firebase Infra & Emulator Suite:**
  - `firebase.json` and `.firebaserc` configuring Auth (`127.0.0.1:9099`), Firestore (`127.0.0.1:8080`), and Emulator UI (`127.0.0.1:4000`).
  - `firestore.rules` enforcing deny-by-default access, owner/staff scoping, role self-escalation prevention, and append-only `audit_log`.
- **Seeding, Migration & Developer Tooling:**
  - Idempotent `scripts/seed.ts` (`npm run seed`, `npm run seed:reset`) creating 6 Firebase Auth demo accounts with custom claims and relationally consistent domain records across all 10 Firestore collections.
  - `scripts/migrate-from-postgres.ts` with `--dry-run` support for migrating legacy PostgreSQL dumps to Cloud Firestore.
  - Windows one-click launcher (`run.bat`) and unified `npm run dev:all` script.
  - Vercel production deployment configuration and updated `next.config.ts` CSP directives for Firebase Auth/Firestore and emulators.
- **Verification & Automated Test Suites:**
  - `tests/rules/firestore.rules.test.ts` (`npm run test:rules`) verifying security rules against the Firestore Emulator (`10/10` passing).
  - `tests/unit/auth-and-store.test.ts` and `tests/unit/helpers/firebaseTestMock.ts` (`102/102` Vitest unit tests passing).
  - Updated Playwright mobile-chromium E2E suite (`tests/e2e/smoke.spec.ts`, `4/4` passing against Auth + Firestore Emulators).

### Changed

- Migrated borrower (`/login`, `/register`, `/dashboard/*`) and staff (`/officer/login`, `/officer/*`, `/admin/*`) flows to attach live `Authorization: Bearer <idToken>` headers on every API call and offline queue sync flush.
- Updated `GET /api/admin/overview` (plus added `PATCH`) to read and persist real Firestore `users` status instead of static `DEMO_USERS_BY_ID`.
- Updated `README.md`, `.env.example`, `.gitignore`, `playwright.config.ts`, and `.github/workflows/ci.yml` for Firebase Auth + Firestore.

### Removed

- Neon PostgreSQL (`@neondatabase/serverless`), Drizzle ORM (`drizzle-orm`, `drizzle-kit`), `drizzle.config.ts`, `db/schema.ts`, `db/migrations/0000_init.sql`, `db/seed.ts`, and `lib/db/client.ts`.
- `DEMO_MODE` auth bypasses, `x-demo-user` / `x-demo-role` headers, `creditsetu_demo_session` cookies, hardcoded `123456` OTP checks, and `app/officer/_lib/mockFallback.ts`.

### Security

- Enforced strict server-side `verifyIdToken` authentication on all protected API endpoints; legacy demo headers/cookies now return `401 UNAUTHORIZED`.
- Added in-transaction consent/case `WITHDRAWN` checks (`StoreStateError`) in `saveProfileAndUpdateCase`, `saveExplanationAndUpdateCase`, and `createReferralAndUpdateCase` to prevent TOCTOU resurrection after consent withdrawal.
- Added portal role guards on `/dashboard/*` (borrower-only) and `/officer/cases/[id]` (officer-only).

### Fixed

- Fixed `recordOfficerDecision` to clear `needsHuman` on `APPROVED` / `REJECTED` decisions so resolved cases exit the `needs_human` queue.
- Fixed cross-consent `caseId` check in `withdrawConsentTransaction` so withdrawing consent `C1` cannot close a case belonging to consent `C2`.
- Fixed `OfficerLoginCard` inline error persistence when a non-privileged borrower attempts to sign into staff portals.
- Fixed `/dashboard/schemes` empty-search state and `/dashboard/settings` hardcoded fallback string.
- Fixed gRPC proxy tunneling (`NO_PROXY=127.0.0.1,localhost`) when connecting Admin SDK to local Firebase Emulators.
