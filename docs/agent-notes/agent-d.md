# Agent D Notes — Backend, DB, Consent, Auth, Audit, and API Routes

## Owned Files Implemented
- **Database & Seed**:
  - `lib/db/client.ts` — `@neondatabase/serverless` `Pool` + `drizzle-orm/neon-serverless` client + `pingPostgres()` health check.
  - `lib/db/seed-data.ts` — Deterministic seed dataset: 3 users (`user-demo-1..3`), 2 officers (`officer-demo-1..2`), 1 admin (`admin-demo-1`), 2 CSC helpers (`CSC-OD-104`, `CSC-UP-209`), and 6 cases covering `CONSENT_RECORDED`, `NEEDS_OFFICER`, `APPROVED`, `REJECTED`, `INFO_REQUESTED`, plus an overdue SLA case (`33333333-3333-4333-8333-333333333306`) for F8.
  - `lib/db/store.ts` — Dual-mode store (`postgres` when `DATABASE_URL` is set, `globalThis.__creditsetuMemoryStore` when `DEMO_MODE=true` and `DATABASE_URL` is unset). Includes atomic P1 consent withdrawal (`withdrawConsentTransaction`), data-minimized `profiles`, SLA breach checks, idempotency storage, and sliding-window rate limits.
  - `db/seed.ts` — CLI seed script (`npm run db:seed`) using `onConflictDoNothing` transactions for Postgres, or reporting memory-demo counts when `DATABASE_URL` is unset.
- **Auth & RBAC**:
  - `lib/auth/session.ts` — Firebase Admin SDK Bearer ID token verification (Node runtime) + `DEMO_MODE=true` verification (`x-demo-user` / `x-demo-role` headers and `creditsetu_demo_session` cookie). Blocks role-spoofing (`403 FORBIDDEN`) and cross-user IDOR (`403 FORBIDDEN`).
- **Audit**:
  - `lib/audit/sanitize.ts` & `lib/audit/logger.ts` — Append-only `writeAuditEvent` & read-only `queryAuditEvents` with automatic `actorRef` masking and metadata PII redaction/masking. Zero update/delete methods exposed.
- **API Middleware & Engine Adapters**:
  - `lib/api/middleware.ts` — Zod -> `ApiError` formatting, F9 `Idempotency-Key` replay (`runProtectedMutation`), and per-IP + per-user sliding-window rate limiting (`RATE_LIMIT_PER_MIN`, default 30) returning `429 RATE_LIMITED` + writing `RATE_LIMITED` audit events.
  - `lib/api/engines.ts` — Standalone adapter shims for Agent F (scoring/connectors/schemes) and Agent C (AI explain/STT).
- **14 API Routes (`app/api/**`)**:
  - All 14 routes matching `docs/API.md` with `export const runtime = "nodejs"`.

## Phase 2 Integration Instructions for Agent G
To wire Agent D's backend to Agent F (`lib/scoring/**`, `lib/connectors/**`) and Agent C (`lib/ai/**`) on `main`:

1. **Swap `lib/api/engines.ts`**:
   - Replace `runProfileBuildEngine(...)` body to call Agent F's connectors + deterministic scoring engine + scheme matcher, returning `{ profile, schemes, connectorLogs }`.
   - Replace `runExplainEngine(...)` body to call Agent C's AI router (`groq -> nvidia -> template`) + PII tokenizer (`lib/ai/pii.ts`), returning `Explanation`.
   - Replace `runTranscribeEngine(...)` body to call Agent C's Groq Whisper STT / fallback helper, returning `{ text, lang, provider, confidence }`.
   - Update `getAiRuntimeStatus()` to read Agent C's real circuit-breaker state and daily AI call counter.
2. **No route file changes needed** unless Agent F/C require extra fields not already in `lib/contracts.ts` — all 14 routes depend only on `lib/api/engines.ts`, `lib/db/store.ts`, `lib/auth/session.ts`, `lib/audit/logger.ts`, and `lib/api/middleware.ts`.
3. **Database Migrations & Seeding**:
   - Ensure `db/migrations/0000_init.sql` is applied on Neon before running `npm run db:seed`.
