# Cloud Firestore Schema Contract (`docs/firestore-schema.md`)

**Status:** FROZEN (Phase 2 Contract)  
**Target Database:** Cloud Firestore (Native Mode) — Project `ai-for-bharat-8dee3` / Local Firestore Emulator (`127.0.0.1:8080`)

## 1. Old Postgres Table → Firestore Collection Mapping

| Old Postgres Table | Firestore Collection | Document ID Strategy | Notes |
|---|---|---|---|
| `users` | `users` | `{uid}` (Firebase Auth UID) | Auto-created on signup (`/api/auth/profile`) or first authenticated API call (`ensureUser`). |
| `helpers` | `helpers` | `{helperId}` (e.g. `CSC-OD-104`) | Assisted-mode CSC/BC helpers. |
| `consents` | `consents` | `{consentId}` (UUID v4) | AA-inspired consent artefacts. |
| `profiles` | `profiles` | `{profileId}` (UUID v4) | Cash-flow readiness profiles (deleted atomically on consent withdrawal). |
| `cases` | `cases` | `{caseId}` (UUID v4) | Denormalizes `maskedUserRef`, `timeline[]`, `explanation`, and latest profile/referral links. |
| `referrals` | `referrals` | `{referralId}` (UUID v4) | Denormalizes `userId` for security rules & user-scoped queries. |
| `officer_actions` | `officer_actions` | `{actionId}` (UUID v4) | Immutable audit of officer decisions on a case/referral. |
| `audit_log` | `audit_log` | `{eventId}` (UUID v4) | Append-only audit events (`create` only in backend; all client writes & any updates/deletes denied). |
| `idempotency_keys` | `idempotency_keys` | `{sha256Key}` | Hash of `${userId}:${route}:${idempotencyKey}` so `/` in routes never creates subcollection paths. |
| `rate_limits` | `rate_limits` | `{sanitizedBucketKey}` | `bucketKey` with `:` and `/` replaced by `_` (e.g. `user_uid123`). |

---

## 2. Collection Schemas & Field Types

All timestamps in Firestore documents are stored as Firestore `Timestamp` (converted to ISO-8601 strings in repository DTOs so API response shapes remain 100% identical to the original). Server-managed creation/update timestamps use `FieldValue.serverTimestamp()` where appropriate, or deterministic `Timestamp.fromDate(new Date())` when returned synchronously in transaction results.

### 2.1 `users/{uid}`
- `id`: `string` (matches document ID / Firebase Auth UID)
- `role`: `"user" | "officer" | "admin"` (canonical auth role also mirrored in Firebase Auth custom claim `role`)
- `maskedRef`: `string` (e.g. `usr_***1a`, `off_***d1`, `adm_***d1`)
- `preferredLang`: `"en" | "hi" | "or"`
- `personaRef`: `string | null`
- `fullName`: `string | null`
- `mobile`: `string | null` (10-digit Indian mobile string, optional)
- `userCategory`: `string | null` (`farmer | student | vendor | gig_worker | shg_member | other`)
- `email`: `string | null`
- `createdAt`: `Timestamp`
- `updatedAt`: `Timestamp`

### 2.2 `helpers/{helperId}`
- `id`: `string` (e.g. `CSC-OD-104`)
- `displayLabel`: `string`
- `centreCode`: `string`
- `active`: `boolean`
- `createdAt`: `Timestamp`

### 2.3 `consents/{consentId}`
- `id`: `string` (UUID)
- `userId`: `string` (Firebase UID)
- `scopes`: `Array<"upi_summary" | "ledger" | "bill_payments" | "bureau_mock">`
- `purpose`: `string`
- `dataTypes`: `string[]`
- `fiTypes`: `string[]`
- `validFrom`: `Timestamp`
- `validTo`: `Timestamp`
- `status`: `"ACTIVE" | "WITHDRAWN" | "EXPIRED"`
- `lang`: `"en" | "hi" | "or"`
- `helperId`: `string | null`
- `withdrawnAt`: `Timestamp | null`
- `createdAt`: `Timestamp`

### 2.4 `profiles/{profileId}`
- `id`: `string` (UUID)
- `userId`: `string` (Firebase UID)
- `consentId`: `string` (UUID)
- `personaRef`: `string`
- `score`: `number | null`
- `band`: `"EARLY" | "BUILDING" | "READY" | "STRONG" | null`
- `reasons`: `Array<{ code: string; label_key: string; impact: "positive" | "negative" | "neutral"; detail: string }>`
- `subScores`: `Array<{ key: string; label_key: string; weight: number; score: number; available: boolean; detail: string }>`
- `dataSufficient`: `boolean`
- `sourcesUsed`: `ConsentScope[]`
- `degraded`: `boolean`
- `synthetic`: `boolean` (always `true`)
- `expiresAt`: `Timestamp`
- `builtAt`: `Timestamp`

### 2.5 `cases/{caseId}`
- `id`: `string` (UUID)
- `userId`: `string` (Firebase UID)
- `maskedUserRef`: `string` (denormalized from `users/{uid}.maskedRef` for zero-join officer queue reads)
- `consentId`: `string | null`
- `profileId`: `string | null`
- `personaRef`: `string`
- `lang`: `"en" | "hi" | "or"`
- `status`: `"SUBMITTED" | "CONSENT_RECORDED" | "PROFILE_BUILT" | "EXPLAINED" | "NEEDS_OFFICER" | "APPROVED" | "REJECTED" | "INFO_REQUESTED" | "WITHDRAWN"`
- `userQuery`: `string | null`
- `helperId`: `string | null`
- `assistedMode`: `boolean`
- `explanation`: `Explanation | null`
- `aiTier`: `"groq" | "nvidia" | "template" | "none"`
- `confidence`: `number | null`
- `needsHuman`: `boolean`
- `escalationReason`: `string | null`
- `timeline`: `Array<{ ts: string; status: CaseStatus; note: string; actorRole: Role }>`
- `slaDueAt`: `Timestamp`
- `slaBreached`: `boolean`
- `createdAt`: `Timestamp`
- `updatedAt`: `Timestamp`

### 2.6 `referrals/{referralId}`
- `id`: `string` (UUID)
- `caseId`: `string` (UUID)
- `userId`: `string` (Firebase UID — denormalized for rules/queries)
- `lenderRef`: `string`
- `externalRef`: `string | null`
- `status`: `CaseStatus`
- `officerId`: `string | null`
- `reason`: `string | null`
- `decidedAt`: `Timestamp | null`
- `createdAt`: `Timestamp`

### 2.7 `officer_actions/{actionId}`
- `id`: `string` (UUID)
- `caseId`: `string` (UUID)
- `referralId`: `string | null`
- `officerId`: `string` (Firebase UID)
- `decision`: `"APPROVED" | "REJECTED" | "INFO_REQUESTED"`
- `reason`: `string`
- `createdAt`: `Timestamp`

### 2.8 `audit_log/{eventId}`
- `id`: `string` (UUID)
- `ts`: `Timestamp`
- `actorType`: `"USER" | "OFFICER" | "ADMIN" | "SYSTEM" | "AI"`
- `actorRef`: `string` (always masked)
- `actorRefLower`: `string` (lowercase `actorRef` for search)
- `role`: `"user" | "officer" | "admin"`
- `action`: `AuditAction`
- `caseId`: `string | null`
- `modelTier`: `"groq" | "nvidia" | "template" | "none"`
- `confidence`: `number | null`
- `inputHash`: `string | null`
- `outputSummary`: `string | null`
- `metadata`: `Record<string, unknown>`

### 2.9 `idempotency_keys/{keyHash}`
- `key`: `string` (`${userId}:${route}:${idempotencyKey}`)
- `route`: `string`
- `responseHash`: `string`
- `statusCode`: `number`
- `responseBody`: `Record<string, unknown>`
- `createdAt`: `Timestamp`

### 2.10 `rate_limits/{sanitizedBucketKey}`
- `bucketKey`: `string`
- `count`: `number`
- `windowStart`: `Timestamp`
- `updatedAt`: `Timestamp`

---

## 3. Required Composite Indexes (`firestore.indexes.json`)

1. `cases`: `userId` (`ASCENDING`), `createdAt` (`DESCENDING`)
2. `cases`: `status` (`ASCENDING`), `createdAt` (`DESCENDING`)
3. `profiles`: `userId` (`ASCENDING`), `builtAt` (`DESCENDING`)
4. `referrals`: `caseId` (`ASCENDING`), `createdAt` (`DESCENDING`)
5. `audit_log`: `action` (`ASCENDING`), `ts` (`DESCENDING`)
6. `audit_log`: `caseId` (`ASCENDING`), `ts` (`DESCENDING`)
7. `audit_log`: `action` (`ASCENDING`), `caseId` (`ASCENDING`), `ts` (`DESCENDING`)

---

## 4. Security Intent (`firestore.rules`)

- **Deny-by-default:** Match `/{document=**} { allow read, write: if false; }`.
- **Server-first writes:** Sensitive financial/consent/audit collections (`consents`, `profiles`, `cases`, `referrals`, `officer_actions`, `audit_log`, `idempotency_keys`, `rate_limits`, `helpers`) are written exclusively via Next.js API routes using `firebase-admin` (which bypasses rules). Client direct writes to those collections are **denied**.
- **Client direct reads (strictly scoped):**
  - `users/{uid}`: authenticated user can `read` own document (`request.auth.uid == uid`); `admin` claim (`request.auth.token.role == "admin"`) can `read` any user doc. Client `create`/`update` on `users/{uid}` allowed only for own doc AND **cannot** set or escalate `role` (`request.resource.data.role == "user"` on create, immutable `role` on update); `delete` denied.
  - `cases/{caseId}`: `read` allowed if `resource.data.userId == request.auth.uid` OR `request.auth.token.role in ["officer", "admin"]`. Client `write` denied.
  - `consents/{consentId}`, `profiles/{profileId}`, `referrals/{referralId}`: `read` allowed if `resource.data.userId == request.auth.uid` OR `request.auth.token.role in ["officer", "admin"]`. Client `write` denied.
  - `officer_actions/{actionId}`: `read` allowed if `request.auth.token.role in ["officer", "admin"]`. Client `write` denied.
  - `audit_log/{eventId}`: `read` allowed ONLY if `request.auth.token.role == "admin"`. `create`, `update`, `delete` explicitly denied for all clients.
  - `helpers/{helperId}`: `read` allowed for authenticated users (`request.auth != null`). Client `write` denied.
  - `idempotency_keys`, `rate_limits`: `read, write: if false` (server-only).
