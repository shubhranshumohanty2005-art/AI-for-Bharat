# Contributing to CreditSetu Lite

Thank you for contributing to **CreditSetu Lite** (`AI-for-Bharat`). Every pull request helps make alternative cash-flow readiness education safer, clearer, and more accessible for first-time borrowers.

## Development Setup

1. Fork `shubhranshumohanty2005-art/AI-for-Bharat` and clone your fork.
2. Ensure **Node.js 20+ LTS**, **Java JDK 17+** (for Firebase Emulators), and **Firebase CLI** (`npm i -g firebase-tools`) are installed.
3. Install dependencies and configure local emulator mode:
   ```bash
   npm install
   cp .env.example .env.local
   ```
   Set `USE_FIREBASE_EMULATOR=true` and `NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true` in `.env.local` (or run `run.bat` on Windows).
4. Start the local stack:
   ```bash
   npm run emulators:start
   npm run seed
   npm run dev
   ```

## Branch & Commit Conventions

- Branch off `main` using descriptive names: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, or `chore/<topic>`.
- Use Conventional Commits (`feat:`, `fix:`, `docs:`, `security:`, `test:`, `chore:`) so `.github/release.yml` categorizes release notes automatically.
- Update `CHANGELOG.md` under `[Unreleased]` for user-visible changes.

## Quality & Security Rules

- **Zero Secrets:** Never commit `.env*` (other than `.env.example`), `*service-account*.json`, `*firebase-adminsdk*.json`, or real API keys.
- **Strict TypeScript & ESLint:** `npm run lint` (`@typescript-eslint/no-explicit-any: error`) and `npm run typecheck` must pass with 0 errors.
- **Data Privacy & PII Masking:** Keep PII tokenization (`lib/ai/pii.ts`), masked audit logs (`lib/audit/sanitize.ts`), and consent-withdrawal atomicity intact.
- **Synthetic Disclaimer:** Never present the `0–100` Cash-Flow Readiness score as an official CIBIL score or a guaranteed loan offer.

## Pre-PR Verification Checklist

```bash
npm run lint
npm run typecheck
npm run test
npm run build
firebase emulators:exec --project ai-for-bharat-8dee3 "npm run test:rules && npx tsx scripts/seed.ts && npx playwright test"
```
