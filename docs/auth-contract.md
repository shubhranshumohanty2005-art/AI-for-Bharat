# Auth Contract (`docs/auth-contract.md`)

**Status:** FROZEN (Phase 2 Contract)  
**Identity Provider:** Firebase Authentication (Modular v9+ Client SDK `firebase/auth` + `firebase-admin/auth`)

## 1. Header & Token Format
- All authenticated API requests from client (`userClient.ts`, `officer/_lib/api.ts`, `admin/dashboard`, `offline/queue.ts`) MUST attach:
  ```http
  Authorization: Bearer <firebaseIdToken>
  ```
- Tokens are obtained dynamically via `await auth.currentUser.getIdToken()` (and refreshed automatically by Firebase SDK; `getIdToken(true)` on 401 retry or role claim change).
- **Removed legacy mechanisms:** `x-demo-user`, `x-demo-role`, `creditsetu_demo_session` cookie, and hardcoded `otp === "123456"` are **eliminated** from production/runtime auth.

## 2. Server Decoded-User Session Shape (`AuthSession`)
Attached by `authenticateRequest(req)` / `requireAuth(req, allowedRoles)` in `lib/auth/session.ts`:
```ts
export interface AuthSession {
  userId: string;           // Firebase Auth UID (decoded.uid)
  role: Role;               // "user" | "officer" | "admin" (from decoded.role custom claim, fallback users/{uid}.role, default "user")
  maskedRef: string;        // Non-PII masked reference via maskActorRef(decoded.uid)
  email: string | null;     // decoded.email ?? null
  tokenName?: string | null;
  signInProvider?: string | null; // e.g. "google.com" | "password"
  authProvider?: string | null;   // Normalized "google" | "password"
  emailVerified?: boolean;
  authMode: "firebase";
}
```

## 3. Custom Claims & `users/{uid}` Role Model
- **Custom Claim Name:** `role` with allowed values `"user" | "officer" | "admin"`.
- **Default Role:** `"user"` (borrower). Any user without a `role` custom claim is treated as `"user"` unless `users/{uid}` or custom claims specify otherwise (custom claim is authoritative; `scripts/set-role.ts` sets both `admin.auth().setCustomUserClaims(uid, { role })` and updates `users/{uid}.role`).
- **Role Assignment Rules:**
  - Borrowers (`/register`, `/login`): always role `"user"`.
  - Officers (`/officer/*`): requires custom claim `role === "officer"` (or `"admin"` for read-only queue/audit views; decisions strictly require `"officer"`).
  - Compliance Admins (`/admin/*`): requires custom claim `role === "admin"`.

## 4. `users/{uid}` Profile Document
Created/updated via `POST /api/auth/profile` (on registration/login) and `ensureUser()` on backend:
```ts
export interface UserProfile {
  id: string;                 // Firebase UID
  role: Role;                 // "user" | "officer" | "admin"
  maskedRef: string;          // e.g. "usr_***1a"
  preferredLang: Lang;        // "en" | "hi" | "or"
  personaRef: string | null;  // e.g. "gig-rider"
  fullName: string | null;
  mobile: string | null;
  userCategory: string | null;
  email: string | null;
  authProvider?: string;      // "google" | "password"
  providers?: string[];       // Linked Firebase provider IDs e.g. ["google.com"]
  emailVerified?: boolean;
  createdAt: string;          // ISO-8601
  updatedAt: string;          // ISO-8601
}
```

## 5. Auth Flows
- **Borrower Signup (`/register`):**
  1. Client calls `createUserWithEmailAndPassword(auth, email, password)` + `updateProfile(user, { displayName: fullName })`.
  2. Client obtains `idToken = await user.getIdToken()` and calls `POST /api/auth/profile` with `{ fullName, mobile, preferredLang, userCategory, personaRef }`.
  3. Server verifies `idToken`, creates `users/{uid}` in Firestore (`role: "user"`), returns `200 { profile }`.
  4. Optional email verification (`sendEmailVerification`) may be sent non-blockingly or triggered from settings.
- **Google Sign-In (`/login`, `/register`, `/officer/login`):**
  1. Client uses `GoogleAuthProvider` (`email`, `profile`, `prompt: "select_account"`) with `signInWithPopup` primary and automatic `signInWithRedirect` + `getRedirectResult` fallback (when popups are blocked or cancelled on mobile/in-app browsers), silently ignoring `auth/popup-closed-by-user`.
  2. On `auth/account-exists-with-different-credential`, client stores pending OAuth credential and automatically runs `linkWithCredential` after the user signs in with email/password.
  3. For new Google users (`getAdditionalUserInfo(result).isNewUser`) or missing profile docs, client calls idempotent `POST /api/auth/profile` (`role: "user"` forced server-side from verified token; existing profiles are returned unmodified) and refreshes `getIdToken(true)` before routing.
  4. New borrower Google users missing `mobile` or `userCategory` complete a lightweight "Complete your borrower profile" step (`PATCH /api/auth/profile`) inside `DashboardShell` before accessing dashboard screens.
  5. On `/officer/login`, Google users lacking an `officer` or `admin` custom claim are immediately signed out with the role-rejection error.
- **Borrower Login (`/login`):**
  1. Email + Password sign-in via `signInWithEmailAndPassword(auth, email, password)`.
  2. Quick Demo Login tab signs into real seeded Firebase Auth demo accounts (using `signInWithEmailAndPassword` against seeded accounts in Emulator/Firebase Auth — zero fake cookie/header bypasses!).
  3. Forgot Password flow via `sendPasswordResetEmail(auth, email)`.
  4. `AuthProvider` listens to `onAuthStateChanged(auth, ...)`, fetches `getIdTokenResult()` + `GET /api/auth/profile`, hydrates `BorrowerContext`.
- **Officer & Admin Login (`/officer/login` or inline `<OfficerLoginCard />`):**
  1. `signInWithEmailAndPassword(auth, email, password)` via Firebase Auth.
  2. Reads `tokenResult.claims.role`. Rejects with clear role error if user lacks `"officer"` or `"admin"` claim.
  3. Quick Demo Officer / Demo Admin buttons sign into real seeded Firebase Auth accounts (`officer1@creditsetu.demo` / `admin@creditsetu.demo`).
- **Sign Out:** Calls `signOut(auth)` and clears client React state + local UI preferences.

## 6. Error Response Shapes (Unchanged `ApiError` Contract)
All 401/403 responses keep the exact `ApiError` structure:
```json
{
  "code": "UNAUTHORIZED" | "FORBIDDEN",
  "message_key": "errors.unauthorized" | "errors.invalid_token" | "errors.forbidden" | "errors.idor_forbidden",
  "details": { ... }
}
```
- **401 Unauthorized:** Missing/malformed `Authorization: Bearer <token>`, expired/revoked/invalid Firebase ID token (`errors.invalid_token`), or Firebase Admin not configured (`errors.firebase_not_configured`).
- **403 Forbidden:** Valid token whose `role` claim is not in `allowedRoles` (`errors.forbidden` with `details: { requiredRoles }`), or borrower accessing another user's case/consent (`errors.idor_forbidden`).
