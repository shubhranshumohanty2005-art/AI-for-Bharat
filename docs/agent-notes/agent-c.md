# Agent C Notes — CreditSetu Lite AI Layer (`agent/c-ai`)

## Owned Files Created / Updated
- `lib/ai/pii.ts`: PII tokenizer (`maskPii`, `maskProfileForLlm`), safe display ref unmasker (`unmaskPii`), and prompt-injection sanitizer (`sanitizePromptInput`).
- `lib/ai/guardrails.ts`: Strict Zod JSON parser (`validateAiJson` using `AiExplanationSchema` from `@/lib/contracts`) and multilingual safety blocklist (`checkGuardrails`) across English, Hindi, and Odia.
- `lib/ai/templates.ts`: Deterministic Class-6 plain-language template matrix (`REASON_TEMPLATES`) covering all 10 `ReasonCode` values x 3 languages (`en`, `hi`, `or`), plus `buildTemplateExplanation` returning `tier: "template"`, `synthetic: true`, multilingual `disclaimer`, and `<= 300`-char `smsSummary`.
- `lib/ai/router.ts`: Tiered router (`Groq` -> `NVIDIA NIM` -> `template`) with temperature `0.2`, `AI_TIMEOUT_MS` (default `8000`), per-provider circuit breakers (3 consecutive failures -> open -> `30s` cooldown -> single half-open probe), `AI_DAILY_CALL_CAP` (default `2000`), failure simulation toggles (`SIMULATE_GROQ_FAIL`, `SIMULATE_NVIDIA_FAIL`, `opts.simulate`), 1 JSON repair-prompt retry, 1 guardrail regeneration retry, `AI_CONFIDENCE_THRESHOLD` (`0.70`) enforcement in `classifyConfidence`, Groq Whisper (`whisper-large-v3-turbo`) `transcribeAudio` with graceful fallback, `nextSteps`, `getAiHealthState`, and `resetAiRouterStateForTests`.
- `lib/ai/index.ts`: Barrel re-export for `@/lib/ai`.
- `tests/unit/ai.test.ts`: Comprehensive unit test suite covering all router tiers, retries, timeouts, circuit breaker states, PII round-trip & prompt isolation, prompt injection stripping, multilingual guardrails, daily cap guard, confidence classification, Whisper STT fallback, and all 10 x 3 template combinations.

## Integration Notes for Other Agents
- `POST /api/explain` can call `explainScore(profile, lang, { userQuery, simulate })` directly; the returned `ExplainScoreResult` satisfies `Explanation` from `@/lib/contracts` and also exposes optional `dailyCapReached`, `guardrailBlocked`, and `attemptedTiers` metadata for audit logging (`DAILY_AI_CAP_REACHED`, `GUARDRAIL_BLOCK`, `AI_EXPLANATION`, `LOW_CONFIDENCE_ESCALATION`).
- `POST /api/transcribe` can call `transcribeAudio(audioBytes, lang, mimeType, { textFallback })` which matches the `{ text, lang, provider, confidence }` response contract.
- `GET /api/health` can call `getAiHealthState()` which exposes `{ groqConfigured, nvidiaConfigured, circuitState, dailyCallsUsed, dailyCap, providers, dailyDate }`.
- Tests should call `resetAiRouterStateForTests()` in `beforeEach` to isolate circuit-breaker and daily-cap counters.
