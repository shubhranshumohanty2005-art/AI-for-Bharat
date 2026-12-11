# Environment & Emulator Contract (`docs/env-contract.md`)

**Status:** FROZEN (Phase 2 Contract)

## 1. Fixed Emulator Ports (`firebase.json`)
- **Firebase Auth Emulator:** `127.0.0.1:9099`
- **Cloud Firestore Emulator:** `127.0.0.1:8080`
- **Firebase Emulator UI:** `127.0.0.1:4000`
- **Project ID (shared for local emulator & live project):** `ai-for-bharat-8dee3`

## 2. Environment Variables

### 2.1 Firebase Client (Next.js Browser — `NEXT_PUBLIC_*`)
| Variable | Required | Default / Example | Description |
|---|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Yes | `AIzaSy...` | Firebase Web App API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Yes | `ai-for-bharat-8dee3.firebaseapp.com` | Firebase Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Yes | `ai-for-bharat-8dee3` | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Optional | `ai-for-bharat-8dee3.firebasestorage.app` | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Optional | `641959013915` | Firebase messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Yes | `1:641959013915:web:...` | Firebase Web App ID |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Optional | `G-...` | Analytics measurement ID |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATOR` | Local Dev | `false` (or `true` in emulator mode) | Connects client `firebase/auth` (`http://127.0.0.1:9099`) & `firebase/firestore` (`127.0.0.1:8080`) |
| `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` | Local Dev | `127.0.0.1:9099` | Client Auth emulator host:port |
| `NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST` | Local Dev | `127.0.0.1:8080` | Client Firestore emulator host:port |

### 2.2 Firebase Admin & Emulators (Server / Scripts)
| Variable | Required | Default / Example | Description |
|---|---|---|---|
| `FIREBASE_PROJECT_ID` | Yes | `ai-for-bharat-8dee3` | Server Firebase project ID |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Live (opt if inline env set) | `./service-account.json` | Path to Firebase Admin SDK JSON (gitignored!) |
| `FIREBASE_ADMIN_PROJECT_ID` | Alt to JSON path | `ai-for-bharat-8dee3` | Admin SDK project ID |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Alt to JSON path | `firebase-adminsdk-...@...` | Admin SDK service account email |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Alt to JSON path | `"-----BEGIN PRIVATE KEY-----\n..."` | Admin SDK PEM private key |
| `USE_FIREBASE_EMULATOR` | Local Dev/Test | `false` (`true` for emulator runs) | Auto-configures `FIREBASE_AUTH_EMULATOR_HOST` & `FIRESTORE_EMULATOR_HOST` |
| `FIREBASE_AUTH_EMULATOR_HOST` | Local Dev/Test | `127.0.0.1:9099` | Admin SDK Auth emulator endpoint |
| `FIRESTORE_EMULATOR_HOST` | Local Dev/Test | `127.0.0.1:8080` | Admin SDK Firestore emulator endpoint |

### 2.3 Existing App & AI Variables (Preserved Unchanged)
| Variable | Required | Default | Description |
|---|---|---|---|
| `GROQ_API_KEY` | Yes (for Tier-1 AI & Whisper) | — | Groq API key |
| `NVIDIA_API_KEY` | Yes (for Tier-2 AI) | — | NVIDIA NIM API key |
| `APP_ENV` | Yes | `development` | `development` \| `test` \| `ci` \| `production` |
| `AI_TIMEOUT_MS` | No | `8000` | AI fetch timeout (ms) |
| `AI_DAILY_CALL_CAP` | No | `2000` | Daily AI call circuit-breaker cap |
| `AI_CONFIDENCE_THRESHOLD` | No | `0.70` | Auto-escalation threshold |
| `RATE_LIMIT_PER_MIN` | No | `30` | Per-IP and per-user 60s window limit |
| `SIMULATE_GROQ_FAIL` | No | `false` | Failure drill toggle |
| `SIMULATE_NVIDIA_FAIL` | No | `false` | Failure drill toggle |
| `OFFICER_SLA_HOURS` | No | `24` | Case SLA hours |

### 2.4 Redis Cache & Rate Limiting (Optional — Fail-Open)
| Variable | Required | Default | Description |
|---|---|---|---|
| `UPSTASH_REDIS_REST_URL` | Optional (Prod) | — | Upstash Redis REST endpoint URL (falls back to `KV_REST_API_URL` or bounded in-memory LRU when unset) |
| `UPSTASH_REDIS_REST_TOKEN` | Optional (Prod) | — | Upstash Redis REST token (falls back to `KV_REST_API_TOKEN`) |
| `CACHE_ENABLED` | No | `true` | Set to `false` to bypass read cache and Redis rate limiting |
| `CACHE_DEFAULT_TTL_SECONDS` | No | `30` | Default cache TTL (seconds) when not explicitly specified |

### 2.5 Removed Variables
- `DATABASE_URL` (Neon Postgres removed)
- `DEMO_MODE` (Completely removed; production uses real Firebase Auth + Firestore and emulator tests use `USE_FIREBASE_EMULATOR=true` with `tests/fixtures/emulator-seed.ts`)
