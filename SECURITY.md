# Security Policy

## Supported Versions

| Version | Supported | Notes |
|---|---|---|
| `1.2.x` (`main`) | Yes | Active Firebase Auth + Cloud Firestore release (staff-hardened, no demo mode) |
| `< 1.0.0` (legacy Neon/Drizzle) | No | Deprecated; migrate to `1.0.x` |

## Reporting a Vulnerability

**Do NOT open a public GitHub Issue for security vulnerabilities.**

Report vulnerabilities privately through **GitHub Security Advisories**:
- https://github.com/shubhranshumohanty2005-art/AI-for-Bharat/security/advisories/new

Please include:
- A clear description of the vulnerability and affected files/routes/Firestore rules.
- Reproduction steps or proof-of-concept (using local Firebase Emulator test fixtures only).
- Potential impact (e.g., IDOR, role escalation, Firestore rule bypass, PII leakage).

You will receive an acknowledgment within **48 hours**, and we aim to provide a fix or mitigation timeline within **7 days**.

## Credential & Key Handling Rules

- **Never** post, commit, or attach Firebase Admin SDK service-account JSON files (`*service-account*.json`, `*firebase-adminsdk*.json`), `.env*` files, `FIREBASE_ADMIN_PRIVATE_KEY`, `GROQ_API_KEY`, or `NVIDIA_API_KEY` in issues, pull requests, or advisories.
- Client `NEXT_PUBLIC_FIREBASE_*` keys identify the Firebase Web App and are protected by **Firestore Security Rules** (`firestore.rules`), **Firebase Auth custom claims**, and **Firebase Authorized Domains**.
- All sensitive writes (`consents`, `profiles`, `cases`, `referrals`, `officer_actions`, `audit_log`, `idempotency_keys`, `rate_limits`) are blocked from client SDKs in `firestore.rules` and must execute exclusively through authenticated Next.js API routes using `firebase-admin`.
