# Architecture & Engineering Decisions (`DECISIONS.md`)

Every significant technical, UX, privacy, and operational choice is recorded here with alternatives considered and rationale.

---

## D1. Tailwind CSS v3.4 with Explicit Tokens over Tailwind v4 CSS-only Config
- **Decision**: Use `tailwindcss@^3.4.17` with `tailwind.config.ts` defining `#0B2A5B` (deep blue), `#F59E0B` (saffron), `#FFF9F0` (warm cream), 18px base typography, 12-16px radii, and 48px minimum touch targets.
- **Alternatives Considered**: Tailwind v4 `@theme` CSS variables; CSS Modules.
- **Reason**: Next.js 15 + Tailwind v3.4 is battle-tested with Vitest/PostCSS and directly satisfies the spec's `tailwind.config.ts` token requirement with minimal build overhead.

## D2. Single Shared `node_modules` via Windows Directory Junctions in Git Worktrees
- **Decision**: Install npm dependencies once on `main` and link `node_modules` into per-agent git worktrees via NTFS directory junctions (`mklink /J`).
- **Alternatives Considered**: Running `npm install` in 7 separate worktrees; single branch sequential edits.
- **Reason**: Avoids 7x disk usage and CPU/network contention on the host machine while maintaining strict branch/worktree isolation per agent.

## D3. PostgreSQL Trigger + Role Guard for Append-Only `audit_log`
- **Decision**: Enforce immutability of `audit_log` via a `BEFORE UPDATE OR DELETE` PostgreSQL trigger (`prevent_audit_log_mutation()`) in `db/migrations/0000_init.sql`, in addition to omitting update/delete helpers from `lib/audit`.
- **Alternatives Considered**: Application-layer-only immutability; `REVOKE UPDATE, DELETE` only.
- **Reason**: Serverless Neon connections often run as the database owner role where `REVOKE` alone can be bypassed by ownership; a trigger guarantees immutability even for owner connections.

## D4. Dual Storage Adapter (Neon Postgres + Demo In-Memory/JSON Fallback)
- **Decision**: Use Drizzle + `@neondatabase/serverless` when `DATABASE_URL` is configured, and provide a deterministic seeded store when `DEMO_MODE=true` and `DATABASE_URL` is unset.
- **Alternatives Considered**: Requiring live Neon Postgres credentials at build/test time.
- **Reason**: Allows `next build`, unit tests, Playwright smoke tests, and hackathon demos to run reliably offline or without exposing live DB secrets, while executing real SQL/transactions against Neon when `DATABASE_URL` is provided.

## D5. Strict PII Tokenization Before Any External LLM Call
- **Decision**: Mask phone numbers, names, Aadhaar/PAN/UPI/account patterns with deterministic session tokens (`<USER_1>`, `<ACCT_1>`) in `lib/ai/pii.ts` before sending prompts to Groq or NVIDIA NIM, unmasking only server-side when needed.
- **Alternatives Considered**: Relying solely on prompt instructions not to echo PII.
- **Reason**: Ensures zero raw PII leaves the server boundary and prevents accidental leakage into third-party LLM logs.

## D6. System Fonts + Inline SVG Icons for 150 KB Route Budget
- **Decision**: Use system UI font stack (with Noto Sans Devanagari / Oriya fallback on OS) and lightweight `lucide-react` / inline SVGs instead of heavy webfont downloads or raster hero images.
- **Alternatives Considered**: Bundling 3 multi-megabyte regional script webfonts.
- **Reason**: Keeps initial route JS+CSS well within the ~150 KB 3G budget for rural low-bandwidth users.

## D7. Deterministic Scoring Separated from Generative Explanation
- **Decision**: Compute the 0-100 Cash-Flow Readiness score, factor sub-scores, and `ReasonCode[]` purely deterministically in `lib/scoring/engine.ts`. LLMs receive only masked factor summaries and reason codes at temperature `0.2`, and cannot alter scores or bands.
- **Alternatives Considered**: Letting an LLM estimate readiness or suggest numeric scores.
- **Reason**: Guarantees reproducibility, auditability, zero hallucinated numbers, and compliance with the safety spec.
