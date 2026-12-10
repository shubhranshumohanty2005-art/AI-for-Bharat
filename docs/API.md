# CreditSetu Lite API Specification

All routes validate input with Zod and return JSON. Errors follow `ApiError`:
```json
{ "code": "ERROR_CODE", "message_key": "errors.error_code", "details": {} }
```
Mutating routes accept an `Idempotency-Key` header (UUID) and replay identical responses on duplicate submissions (F9).
Authentication uses Firebase ID tokens (`Authorization: Bearer <token>`) or `DEMO_MODE=true` demo session headers/cookies (`x-demo-user`, `x-demo-role`).

---

## 1. `POST /api/consent`
- **Role**: `user`
- **Request (Zod)**:
  `{ scopes: ConsentScope[], purpose: string, lang: Lang, validDays?: number (1..365, default 90), helperId?: string, personaRef?: string, userQuery?: string }`
- **Response (`201`)**:
  `{ consent: Consent, caseId: string, synthetic: true }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`, `FORBIDDEN (403)`, `RATE_LIMITED (429)`

## 2. `POST /api/consent/withdraw`
- **Role**: `user`
- **Request (Zod)**:
  `{ consentId: string (uuid), caseId?: string (uuid), reason?: string }`
- **Response (`200`)**:
  `{ withdrawn: true, consentId: string, closedCaseIds: string[], deletedProfilesCount: number }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`, `NOT_FOUND (404)`, `CONSENT_ALREADY_WITHDRAWN (409)`

## 3. `POST /api/transcribe`
- **Role**: `user`
- **Request**: `multipart/form-data` with `audio` file/blob + `lang` (`"en" | "hi" | "or"`) OR JSON `{ textFallback: string, lang: Lang }`
- **Response (`200`)**:
  `{ text: string, lang: Lang, provider: "groq-whisper" | "fallback", confidence: number }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`, `STT_UNAVAILABLE (503)`, `RATE_LIMITED (429)`

## 4. `POST /api/profile/build`
- **Role**: `user`
- **Request (Zod)**:
  `{ caseId: string (uuid), consentId: string (uuid), personaRef: string }`
- **Response (`200`)**:
  `{ profile: CashflowProfile, schemes: SchemeMatch[], connectorLogs: ConnectorResult<unknown>[], caseStatus: CaseStatus }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`, `CONSENT_WITHDRAWN (403)`, `CONSENT_REQUIRED (403)`, `NOT_FOUND (404)`

## 5. `POST /api/explain`
- **Role**: `user`
- **Request (Zod)**:
  `{ caseId: string (uuid), lang: Lang, userQuery?: string, simulate?: "none" | "groq_fail" | "nvidia_fail" | "both_fail" }`
- **Response (`200`)**:
  `{ explanation: Explanation, caseStatus: CaseStatus, escalated: boolean }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`, `CONSENT_WITHDRAWN (403)`, `PROFILE_REQUIRED (400)`, `RATE_LIMITED (429)`

## 6. `POST /api/referrals`
- **Role**: `user`
- **Request (Zod)**:
  `{ caseId: string (uuid), lenderRef: string }`
- **Response (`201`)**:
  `{ referral: Referral, caseStatus: CaseStatus }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`, `CONSENT_WITHDRAWN (403)`, `PROFILE_REQUIRED (400)`, `NOT_FOUND (404)`

## 7. `GET /api/cases`
- **Role**: `user` (own cases only) | `officer` / `admin` (restricted via queue/audit endpoints)
- **Response (`200`)**:
  `{ cases: CaseSummary[] }`
- **Errors**: `UNAUTHORIZED (401)`, `FORBIDDEN (403)`

## 8. `GET /api/cases/:id`
- **Role**: `user` (own case only) | `officer` (assigned/queue case)
- **Response (`200`)**:
  `{ case: CaseSummary, consent: Consent | null }`
- **Errors**: `UNAUTHORIZED (401)`, `FORBIDDEN (403)`, `NOT_FOUND (404)`

## 9. `GET /api/officer/queue`
- **Role**: `officer`, `admin`
- **Query**: `?filter=all|needs_human|pending|approved|rejected|info_requested|sla_overdue&sort=priority|age`
- **Response (`200`)**:
  `{ cases: CaseSummary[], counts: Record<string, number> }`
- **Errors**: `UNAUTHORIZED (401)`, `FORBIDDEN (403)`

## 10. `POST /api/officer/decision`
- **Role**: `officer`
- **Request (Zod)**:
  `{ caseId: string (uuid), decision: "APPROVED" | "REJECTED" | "INFO_REQUESTED", reason: string (min 15 chars, max 1000) }`
- **Response (`200`)**:
  `{ caseId: string, status: CaseStatus, referral: Referral | null, decidedAt: string }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`, `FORBIDDEN (403)`, `CONSENT_WITHDRAWN (409)`, `NOT_FOUND (404)`

## 11. `GET /api/admin/audit`
- **Role**: `admin` (read-only masked audit log)
- **Query**: `?actor=&action=&caseId=&from=&to=&page=1&limit=25`
- **Response (`200`)**:
  `{ events: AuditEvent[], total: number, page: number, limit: number }`
- **Errors**: `UNAUTHORIZED (401)`, `FORBIDDEN (403)`

## 12. `POST /api/assist/start`
- **Role**: `user`
- **Request (Zod)**:
  `{ helperId: string (min 3, max 40), centreCode: string, userConsentConfirmed: true, lang: Lang }`
- **Response (`200`)**:
  `{ helperId: string, displayLabel: string, assistedMode: true, startedAt: string }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`

## 13. `POST /api/assist/end`
- **Role**: `user`
- **Request (Zod)**:
  `{ helperId: string, caseId?: string (uuid) }`
- **Response (`200`)**:
  `{ assistedMode: false, endedAt: string }`
- **Errors**: `VALIDATION_ERROR (400)`, `UNAUTHORIZED (401)`

## 14. `GET /api/health`
- **Role**: public
- **Response (`200`)**:
  `{ ok: true, env: string, demoMode: boolean, db: { ok: boolean, mode: "postgres" | "memory-demo" }, ai: { groqConfigured: boolean, nvidiaConfigured: boolean, circuitState: string, dailyCallsUsed: number, dailyCap: number } }`
