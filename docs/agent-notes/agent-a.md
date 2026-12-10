# Agent A Notes — User UI/UX (`app/(user)/**`, `components/**`)

## Summary of Implementation
Implemented the complete 9-state rural-first, multilingual (`en`, `hi`, `or`) user interface for CreditSetu Lite on `/` (`app/(user)/page.tsx`) and `/timeline` (`app/(user)/timeline/page.tsx`), removing the placeholder `app/page.tsx`.

### Files Created / Modified
- **Removed**: `app/page.tsx`
- **Routes**:
  - `app/(user)/page.tsx` — mounts `<UserJourneyApp />`
  - `app/(user)/timeline/page.tsx` — standalone Referral Status Timeline view with persistent `AppShell`, case switcher, and offline/assisted state awareness
- **Decoupled Mocks & Stubs (`components/mocks/`)** *(ready for Phase 2 swap by Agent G)*:
  - `components/mocks/i18n.ts` — full English (`en`), Hindi (`hi`), and Odia (`or`) translation bundles, Class-6 jargon glossary, sample prompt chips, and consent disclosures
  - `components/mocks/personas.ts` — 3 synthetic thin-file demo personas (`ramesh-kirana`, `lakshmi-shg`, `suresh-vendor`), lenders list (`DEMO_LENDERS`), and sample decided referral (`INITIAL_SAMPLE_CASES`)
  - `components/mocks/speech.ts` — Web Speech API TTS (`speakText`, `stopSpeaking`, `0.8x / 1.0x / 1.2x` speeds) and browser STT capture (`startVoiceCapture`) with clean fallback callback
  - `components/mocks/sync.ts` — `localStorage` persistence for cases, assisted-mode session, and offline queue + `isOfflineBrowser` helper
  - `components/mocks/user-client.ts` — `UserJourneyApi` interface and `mockUserClient` implementation
- **UI Components (`components/user/`)**:
  - `AppShell.tsx` — persistent top bar (`English` / `हिन्दी` / `ଓଡ଼ିଆ`), `SYNTHETIC DATA` badge, `aria-live="polite"` sync status pill with manual Retry & offline test toggle, Withdraw Consent trigger, and high-visibility `"Assisted by <HelperID>"` banner with `"End Assisted Session"`
  - `StepProgress.tsx` — 3-step `"1. Say it"` -> `"2. Check it"` -> `"3. Send it"` progress indicator with `aria-current="step"`
  - `WelcomeScreen.tsx` & `AssistedModePanel.tsx` — language cards, demo persona selector, demo Phone/OTP (`123456`) + Quick Demo Sign-In, and CSC/Family Helper entry with confirmation checkbox
  - `ConsentScreen.tsx` — granular `role="switch"` toggles (`upi_summary`, `ledger`, `bill_payments`, `assisted_help`), plain-language what/why/retention (90d profile / 1yr masked audit)/who-sees disclosures, 90-day validity window, and `"Read aloud"` toggle
  - `SayItScreen.tsx` — `>=64px` accessible mic button (`min-h-[64px] min-w-[64px]`, `motion-safe:animate-pulse`), text fallback, F6 speech failure notice, and localized example chips
  - `CheckItScreen.tsx` — plain-language explanation cards, TTS Listen/Replay/Stop + `0.8x / 1.0x / 1.2x` speed toggles, one-line jargon explainers, and `"A human officer will review this"` notice for low confidence / insufficient data
  - `ResultScreen.tsx` — SVG radial Cash-Flow Readiness gauge (`role="progressbar"`), band badge, prominent `SYNTHETIC DATA` + `"Illustrative Cash-Flow Readiness — NOT a real CIBIL score"` disclaimer, `"Based on fewer sources"` notice on partial consent, PM SVANidhi/Mudra/SHG scheme cards, interactive 90-day checklist, `<300`-char SMS summary with Copy button, and `"Send for Officer Review"` CTA
  - `TimelineView.tsx` — 6-stage visual timeline (`SUBMITTED` -> `CONSENT_RECORDED` -> `PROFILE_BUILT` -> `EXPLAINED` -> `NEEDS_OFFICER` -> Decision) + Officer Written Reason card
  - `WithdrawConsentModal.tsx` — Esc-accessible confirmation dialog (`role="dialog"`) + post-withdrawal confirmation card
  - `SkeletonAndError.tsx` — accessible skeleton loader and friendly retry error banner
  - `UserJourneyApp.tsx` — orchestrator accepting optional `api?: UserJourneyApi` prop

## Phase 2 Handoff Notes for Agent G
- Inject a real API client implementing `UserJourneyApi` into `<UserJourneyApp api={realUserClient} />` (backed by `/api/consent`, `/api/profile/build`, `/api/explain`, `/api/referrals`, `/api/consent/withdraw`, `/api/cases`) and update `app/(user)/timeline/page.tsx` to read from `GET /api/cases`.
- Wire `components/mocks/speech.ts` `startVoiceCapture` to fall back to or call `POST /api/transcribe` (Groq Whisper) with `MediaRecorder` audio blobs.
- Wire `components/mocks/sync.ts` offline queue replay into the real `Idempotency-Key` retry loop and `/api/assist/start` + `/api/assist/end`.
- No edits were made to `lib/contracts.ts` or `tailwind.config.ts`.
