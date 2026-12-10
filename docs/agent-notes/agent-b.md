# Agent B Notes — Voice, i18n, and Offline PWA

**Branch**: `agent/b-voice-offline`  
**Worktree**: `C:\Users\ACER\.gemini\antigravity\scratch\creditsetu-wt\b`

## Owned Files Delivered

### 1. Multilingual i18n (`lib/i18n/`)
- [en.json](../../lib/i18n/en.json), [hi.json](../../lib/i18n/hi.json), [or.json](../../lib/i18n/or.json): 100% key-parity dictionaries across English, Hindi (`hi`), and Odia (`or`) covering:
  - App identity, welcome copy, and language labels
  - 3-step navigation (`Say it`, `Check it`, `Send it`)
  - Granular consent text (`purpose`, `dataTypes`, all 4 `ConsentScope` labels/descriptions, `retention`, `whoCanSee`)
  - Voice UI controls (`0.8x` / `1.0x` / `1.2x` speed, replay, stop) and F6 fallback prompts
  - Plain-language jargon explainers (`utilisation`, `bureau`, `secured_loan`, `thin_file`)
  - All 4 `ScoreBand` labels/summaries (`EARLY`, `BUILDING`, `READY`, `STRONG`)
  - All 10 `ReasonCode` plain explanations
  - All 9 `CaseStatus` labels
  - Sync status labels (`idle`, `saved-offline`, `sending`, `sent`, `failed`)
  - Disclaimers (`"Illustrative Cash-Flow Readiness (synthetic data)"`)
  - API `errors.*` keys matching `docs/API.md`
  - Assisted mode banners, consent withdrawal screens, and SMS summary templates
- [lib/i18n/index.ts](../../lib/i18n/index.ts): Exports `t(lang, key, vars?)`, `dictionaries`, `getReasonLabel`, `getStatusLabel`, `getBandLabel`, `getSyncLabel`, and `formatSmsSummary` (enforcing `<= 300` characters across all 3 languages).

### 2. Voice & Transcription (`lib/voice/speech.ts`)
- Wraps Web Speech API `SpeechRecognition` (`SpeechRecognition` / `webkitSpeechRecognition`) and `SpeechSynthesis` for `"en-IN"`, `"hi-IN"`, and `"or-IN"`.
- Exports capability detection (`isSpeechRecognitionSupported`, `isSpeechSynthesisSupported`, `isLanguageVoiceSupported`).
- Supports speech rate control (`0.8 | 1.0 | 1.2`), `speak`, `replay`, `stopSpeaking`, `stopListening`, `stop`, and `startListening`.
- Implements F6 graceful fallback on unsupported browsers/languages via structured `SpeechErrorInfo`, `transcribeViaServer(audioBlob, lang)` (`POST /api/transcribe` multipart), and `transcribeTextFallback(textFallback, lang)` (`POST /api/transcribe` JSON).

### 3. Offline Mutation Queue & React Hook (`lib/offline/`)
- [lib/offline/queue.ts](../../lib/offline/queue.ts):
  - Uses `idb` (`creditsetu-offline-v1` / `mutations` store with `by-seq` and `by-status` indexes) and safely falls back to an in-memory adapter when `indexedDB` is unavailable (e.g. Node/jsdom tests).
  - `enqueue(url, method, body?, headers?)`: attaches UUID `Idempotency-Key`, assigns strictly monotonic `seq`, and deduplicates identical pending requests (with deterministic key-sorted payload hashing).
  - `flush()`: delivers pending items in FIFO `seq` order under a cross-tab lock (`navigator.locks` with `BroadcastChannel` + in-process mutex fallback).
  - Exponential backoff + equal jitter (`calculateBackoffMs`: base `1000ms`, cap `60000ms`).
  - Moves items to `"dead-letter"` after `MAX_ATTEMPTS = 8` failures while keeping the same `Idempotency-Key` across all retries.
  - `retryFailed()` resets `"dead-letter"` items back to `"pending"` with `attempts = 0`.
- [lib/offline/useSyncStatus.ts](../../lib/offline/useSyncStatus.ts):
  - React hook returning `{ status, pendingCount, failedCount, online, enqueue, flush, retry }`.
  - Automatically flushes queued mutations when `window` transitions back `online`.

### 4. PWA Assets (`public/`)
- [public/manifest.json](../../public/manifest.json): Standalone PWA manifest (`theme_color: #0B2A5B`, `background_color: #FFF9F0`, SVG icons).
- [public/icons/icon-192.svg](../../public/icons/icon-192.svg) & [public/icons/icon-512.svg](../../public/icons/icon-512.svg): Crisp minimal SVG bridge/sun motif icons.
- [public/offline.html](../../public/offline.html): Lightweight offline fallback page in English, Hindi, and Odia.
- [public/sw.js](../../public/sw.js): Versioned cache cleanup (`creditsetu-v1`), app-shell precache, stale-while-revalidate for static/JSON assets, network-first for `/api/` GETs, and navigation offline fallback.

### 5. Unit Tests (`tests/unit/`)
- [tests/unit/i18n.test.ts](../../tests/unit/i18n.test.ts) (7 tests): Key-tree parity across `en`/`hi`/`or`, non-empty translations, all 10 `ReasonCode`s, all 9 `CaseStatus`es, bands, consent scopes, sync labels, interpolation, and SMS `<= 300` char invariant.
- [tests/unit/offline.test.ts](../../tests/unit/offline.test.ts) (6 tests): FIFO ordering, UUID `Idempotency-Key` attachment & retry stability, dedupe, exponential backoff bounds, max 8 attempts -> `"dead-letter"`, manual `retryFailed()`, and concurrent flush lock.

## Verification
- `npx vitest run tests/unit/i18n.test.ts tests/unit/offline.test.ts`: **2 test files passed, 13 tests passed**.
- `npx tsc --noEmit`: **passed (exit 0)**.
