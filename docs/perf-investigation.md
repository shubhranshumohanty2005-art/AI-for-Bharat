# CreditSetu Lite — Performance Investigation & Fix Plan (v1.3.0 -> v1.3.1)

Date: 2026-12-12
Branch: `fix/perf-redis-lag`
Status: Phase 2 — Findings merged & file ownership frozen

## 1. Phase 0 Baseline Measurements (BEFORE)

### 1.1 Production Public Routes (`https://ai-for-bharat-two.vercel.app`, 20 runs each)
| Route | Cold TTFB | Warm Median TTFB | Warm P95 TTFB | Bytes | `x-vercel-cache` | Edge -> Function (`x-vercel-id`) |
|---|---:|---:|---:|---:|---|---|
| `/` | 888.32 ms | 104.77 ms | 326.28 ms | 85,564 | HIT | `bom1 -> bom1` |
| `/login` | 564.85 ms | 100.92 ms | 118.35 ms | 9,150 | HIT | `bom1 -> bom1` |
| `/register` | 528.70 ms | 98.63 ms | 113.88 ms | 23,929 | HIT | `bom1 -> bom1` |
| `/api/health` | **1,918.10 ms** | **633.65 ms** | **1,002.92 ms** | 627 | MISS | **`bom1 -> iad1`** |
| `/api/schemes` | 342.75 ms | 98.13 ms | 115.72 ms | 3,686 | HIT | **`bom1 -> iad1`** |

Live `/api/health` payload check:
- `db: { ok: true, mode: "firestore" }`, `auth: { ok: true }`
- `cache: { driver: "redis", ok: false, latencyMs: 250 }` (also observed `ok: true, latencyMs: 219` during `before-prod.json`)
- Firestore `(default)` database location verified via Admin API: **`asia-south1`** (Mumbai).

### 1.2 Local Production Build (`next start`, 20 runs each) & Emulator Authenticated API (`next dev` + Firebase Emulators, 20 runs each)
| Route | Cold TTFB (local) | Warm Median TTFB | Warm P95 TTFB | Notes |
|---|---:|---:|---:|---|
| `/api/health` (`next start` -> live Firebase) | 416.04 ms | **409.11 ms** | **433.43 ms** | `getAdminAuth().listUsers(1)` on every call |
| `/api/health` (emulator) | 61.21 ms | 13.87 ms | 18.44 ms | Local emulator Auth/Firestore |
| `/api/schemes` (emulator) | 328.35 ms | 10.92 ms | 14.06 ms | `unstable_cache` |
| `/api/auth/profile` (emulator) | 545.10 ms | **108.94 ms** | 110.55 ms | ~108 ms transaction floor |
| `/api/cases` (emulator) | 315.25 ms | **108.35 ms** | 110.42 ms | ~108 ms transaction floor |
| `/api/persona-stats?ref=gig-rider` (emulator) | 359.10 ms | **107.99 ms** | 112.18 ms | Static array yet **108 ms** floor! |
| `/api/officer/queue` (emulator) | 348.72 ms | **106.91 ms** | 111.36 ms | ~108 ms transaction floor |
| `/api/admin/overview` (emulator) | 325.84 ms | **107.95 ms** | 110.16 ms | ~108 ms transaction floor |
| `/api/admin/audit` (emulator) | 309.25 ms | **109.74 ms** | 123.81 ms | ~108 ms transaction floor |

### 1.3 Lighthouse Mobile (`next start`) & Bundle Report (`ANALYZE=true next build`)
- `/` : Perf **100**, FCP `0.8 s`, LCP `0.8 s`, TBT `40 ms`, CLS **`0.029`**, Main Thread **`1,026 ms`**, First Load JS **`152 kB`**, HTML **`85.5 kB`**.
- `/login` : Perf **100**, FCP `0.8 s`, LCP `0.8 s`, TBT `10 ms`, CLS `0`, Main Thread `681 ms`, First Load JS **`184 kB`** (+40 kB vs `/register`'s `144 kB`).
- `/dashboard` : Perf **91**, FCP `0.8 s`, LCP **`3.5 s`** (`3,475 ms`), TBT `30 ms`, CLS `0`, Main Thread `873 ms`, First Load JS **`211 kB`**.

---

## 2. Ranked Root Causes & Fix Matrix

| Rank | Finding | Evidence (Measured) | Fix | Expected Gain | Track |
|---:|---|---|---|---|---|
| 1 | **3 sequential Firestore `runTransaction` calls on every authenticated request** (`ensureUser` + `ip` + `user` rate-limit fallback) | All 6 authenticated emulator routes (including static `/api/persona-stats`) share an identical **106.91–109.74 ms** floor vs **7.91–13.87 ms** for unauthenticated routes (`before-emulator.json`). `lib/auth/session.ts:129` calls `ensureUser()` transaction on every request; `lib/api/middleware.ts:106,124` calls 2 sequential `consumeRateLimitBucket()` Firestore transactions when Redis is absent/open. `staff-event` calls `enforceRateLimit` twice. | Skip `ensureUser` transaction when cached user/claims already exist (`getUserById` / `user:${uid}:ensured`); batch IP+user rate limits; use bounded in-memory sliding window on GETs/fallback instead of 2 Firestore transactions per request. | **-90 to -100 ms** local emulator; **-200 to -500 ms+** prod | FIX-1, FIX-2 |
| 2 | **Upstash Redis sequential HTTP round trips inside 250ms timeout + no L1 cache** | Prod `/api/health` shows single `redis.ping()` = **219–250 ms** (`ok: false, latencyMs: 250`). `cache.set()` runs `set` + `sadd` + `expire` sequentially (3–5 HTTP RTs = 657–1,095 ms > 250 ms timeout), guaranteeing circuit-breaker trips (`lib/cache/index.ts:5,457-469`). When open, `cache.get` returns `null` (0% hits, no L1 fallback). | Add L1 in-memory LRU (microseconds) + L2 Redis with SWR (`waitUntil`/`after`), in-flight request coalescing, jittered TTLs; use `redis.pipeline()` / Lua `EVAL` (1 RT); single-probe half-open circuit breaker (`120 ms` timeout, `0 ms` skip when open); `retry: false`, `readYourWrites: false`. | Eliminates 250 ms timeout loops; L1 hits **<1 ms**; circuit-open penalty **0 ms** | FIX-1 |
| 3 | **Region mismatch (`bom1` Edge -> `iad1` Function -> `asia-south1` Firestore & remote Upstash)** | Every prod API response has `x-vercel-id: bom1::iad1::...` (`before-prod.json`), while Firestore is in **`asia-south1`** (Mumbai) and single Redis ping from `iad1` took **219 ms**. No `vercel.json` or `preferredRegion`. | Add `vercel.json` `"regions": ["bom1"]` and `preferredRegion = "bom1"` on API routes; document/recommend moving Upstash Redis to `ap-south-1` (Mumbai) to co-locate Edge + Functions + Firestore + Redis. | **-150 to -400 ms** cross-region RTT in prod | FIX-2 |
| 4 | **`/api/health` executes `getAdminAuth().listUsers(1)` on every probe** | Local `next start` `/api/health` warm median = **409.11 ms** (p95 **433.43 ms**); prod warm median = **633.65 ms** (p95 **1,002.92 ms**, cold **1,918.1 ms**). | Replace per-request `listUsers(1)` with lightweight credential/app check (or short 60s cached probe / `?deep=1` flag); return `cache: { driver, ok, latencyMs, hitRatio, circuit }` using tiny timeout (`<=120 ms`). | `/api/health` **409 ms -> <20 ms** local; **633 ms -> <150 ms** prod | FIX-1, FIX-2 |
| 5 | **Multi-stage serial auth & data waterfall on `/dashboard` (`LCP 3.5 s`)** | `before-lh-dashboard.json` LCP = **3,475 ms**. `DashboardAuthGuard` -> `AuthProvider` (`firebase/auth` + `getIdTokenResult` + `/api/auth/profile`) -> `DashboardShell` (`ready` waits for `listCases()` -> `getCase()`) -> `usePersonaStats`. | Unblock `AuthProvider` `loading` after token claims (hydrate `/api/auth/profile` in background); unblock `DashboardShell` immediately once authenticated; parallelize cases + persona stats; dedupe `onIdTokenChanged`/`onAuthStateChanged`. | `/dashboard` LCP **3.5 s -> <2.0 s** | FIX-3, FIX-5 |
| 6 | **Eager `firebase/auth` + `getRedirectResult()` waterfall on `/` (`1.4 s` third-party chain) & static `firebase/auth` in `userClient`** | `before-lh-home.json` shows `apis.google.com/js/api.js` (414 ms) -> `cb=gapi.loaded_0` (185 ms) -> `firebaseapp.com/__/auth/iframe` (832 ms) + `iframe.js` (**96 KB** transfer / **292 KB** raw). `userClient` statically imports `lib/firebase/client.ts`, adding **+40 kB** First Load JS to `/login` (`184 kB` vs `/register` `144 kB`). | Gate `getRedirectResult` on `REDIRECT_STORAGE_KEY`; defer `loadFirebaseModules()` on `/` when `AUTH_SESSION_HINT_KEY` is absent; move `firebase/auth` imports behind dynamic `import()` inside `lib/firebase/client.ts` & extract zero-SDK `lib/firebase/errors.ts`. | Removes **~195 KB** transfer (`~585 KB` raw) & **1.4 s** waterfall from `/`; `-35 to -40 kB` on `/login` | FIX-4, FIX-5 |
| 7 | **Artificial 800–4,800 ms sleep in `POST /api/profile/build` & unbounded `audit_log` scan** | `lib/api/engines.ts:94-100` sets `fastMode = false` in production, triggering 4 sequential `200–1200 ms` sleeps in `lib/connectors/runner.ts:45-49`. `queryAuditEventsFromStore` (`lib/db/store.ts:1968`) runs `.get()` on `audit_log` with **no `.limit()`**. | Disable artificial sleep in `runProfileBuildEngine` (`fastMode: true` or parallel connectors); push `from`/`to` bounds + `.limit()`/cursor pagination to `queryAuditEventsFromStore`; cache single `officer:queue:base` snapshot instead of 14 keys; batch audit writes & add `Server-Timing` everywhere. | **-800 to -4,800 ms** on profile build; O(1) bounded audit queries | FIX-2 |
| 8 | **Monolithic i18n (`122.5 KB` source) + `LandingPage` all-client (`63 KB`)** | `redesign.ts` (`51.3 KB`, 3 langs) is pulled onto **every route** by `SwUpdateBanner` (2 strings) and `ThemeToggle` (4 strings); `4862` chunk is **83.7% unused** on `/`. `LandingPage.tsx` (`63 KB`, 37 icons) is 100% `"use client"` (`85.5 KB` HTML, `1,026 ms` main thread). | Extract tiny strings for `SwUpdateBanner`/`ThemeToggle`; dynamically load `hi`/`or` locale bundles on demand (`en` default sync); split static Landing sections to Server Components / lazy-load voice & non-critical islands. | **-40 to -75 KB** uncompressed JS across routes; lower main-thread parse | FIX-4 |
| 9 | **Client re-render cascades, per-row `setInterval` storm, & dark-mode transition/blur jank** | `BorrowerContext` recreates unmemoized `value` + re-fetches `/api/cases` on `lang` switch; `LiveSlaBadge` spawns an independent 30s `setInterval` per row; `/officer/queue` & `/admin/dashboard` render unmemoized/unvirtualized rows without deferred search; `transition-all` + sticky `backdrop-blur` causes repaint jank on theme toggle/scroll. | Memoize & split `BorrowerContext` (remove `lang` from fetch deps, use SWR); single shared clock for `LiveSlaBadge`; `React.memo` + windowing + `useDeferredValue` on queues/audit; remove `backdrop-blur` on sticky headers, pause transitions cleanly during theme switch, respect `prefers-reduced-motion`. | Eliminates keystroke/toggle/scroll jank & redundant refetches | FIX-3, FIX-5 |
| 10 | **`/` mobile CLS `0.029` & `ThemeToggle` mount shift/redundant storage writes** | `LandingPage.tsx:559-569` inserts ~64px CTA after `authLoading` resolves (`div.mt-7` CLS `0.0285`) + `flex-wrap` skeleton width mismatch (`L469-513`). `ThemeProvider` re-writes `localStorage`/cookie on every mount & `ThemeToggle` shifts width on `"System"->"Dark"`. | Use `AUTH_SESSION_HINT_KEY` for immediate `/` auth UI default (or reserve exact slot height); fix `ThemeToggle` label width & skip redundant mount persistence; fix dual `theme-color` meta update. | `/` CLS **`0.029 -> <0.005`**; zero theme mount flash | FIX-5 |
| 11 | **Service worker unbounded `RUNTIME_CACHE` + `/__/auth/*` & dev registration** | `public/sw.js` caches unlimited entries, doesn't exclude `/__/auth/*` or private HTML shells, lacks `/sw.js` `no-cache` header; `BorrowerContext` & `AppShell` register `/sw.js` even in dev. | Remove duplicate `register("/sw.js")` calls; add `Cache-Control: public, max-age=0, must-revalidate` for `/sw.js`; cap `RUNTIME_CACHE` (LRU/max 50), exclude `/__/auth/*` & private routes, clean old caches on activate. | Prevents stale/bloated SW caches & dev SW pollution | FIX-4 |

---

## 3. Frozen Phase 3 File Ownership (Non-Overlapping Parallel Tracks)

- **FIX-1 (Cache & Rate-Limiting)**:
  - `lib/cache/index.ts`
  - `lib/api/middleware.ts` (rate limiting + `ServerTimer` / `Server-Timing` helper)
- **FIX-2 (Server, Auth, Firestore, Regions)**:
  - `vercel.json` (new)
  - `firestore.indexes.json`
  - `lib/firebase/admin.ts`
  - `lib/auth/session.ts`
  - `lib/db/store.ts`
  - `lib/audit/logger.ts`
  - `lib/api/engines.ts`
  - `lib/connectors/runner.ts`
  - `app/api/**/*.ts` (all 19 API route handlers)
- **FIX-3 (Client State, SWR, Dashboard/Officer/Admin Jank)**:
  - `lib/hooks/useDashboardData.ts`
  - `components/dashboard/BorrowerContext.tsx`
  - `components/dashboard/DashboardShell.tsx`
  - `app/dashboard/**/*.tsx`
  - `app/officer/**/*.tsx`
  - `app/admin/**/*.tsx`
- **FIX-4 (Assets, Bundle, i18n, Firebase Client Splitting, SW)**:
  - `next.config.ts`
  - `public/sw.js`
  - `lib/offline/useSwUpdate.ts`
  - `lib/firebase/errors.ts` (new)
  - `lib/firebase/client.ts`
  - `lib/api/userClient.ts`
  - `lib/i18n/index.ts`, `lib/i18n/ui.ts`, `lib/i18n/redesign.ts` (plus lazy locale chunks)
  - `components/offline/SwUpdateBanner.tsx`
  - `components/user/AppShell.tsx`, `components/user/UserJourneyApp.tsx`, `components/user/WelcomeScreen.tsx`
- **FIX-5 (Theme, Layout, Landing Auth-State Rendering)**:
  - `components/ui/ThemeProvider.tsx`
  - `components/ui/ThemeToggle.tsx`
  - `components/auth/AuthProvider.tsx`
  - `components/marketing/LandingPage.tsx` (and any extracted landing client island)
  - `app/(user)/page.tsx`
  - `app/layout.tsx`
  - `app/globals.css`

---

## 4. Phase 4 Verification Results (BEFORE vs AFTER — Local & Emulator)

### 4.1 Authenticated & Public API Routes (20 warm runs, Emulator + `next dev`)
| Route | BEFORE Median | AFTER Median | BEFORE P95 | AFTER P95 | Speedup (Median) |
|---|---:|---:|---:|---:|---:|
| `/api/auth/profile` | 108.94 ms | **8.90 ms** | 110.55 ms | **11.41 ms** | 12.2x |
| `/api/cases` | 108.35 ms | **9.39 ms** | 110.42 ms | **12.79 ms** | 11.5x |
| `/api/persona-stats?ref=gig-rider` | 107.99 ms | **10.13 ms** | 112.18 ms | **15.32 ms** | 10.7x |
| `/api/officer/queue` | 106.91 ms | **11.77 ms** | 111.36 ms | **16.63 ms** | 9.1x |
| `/api/admin/overview` | 107.95 ms | **10.97 ms** | 110.16 ms | **14.22 ms** | 9.8x |
| `/api/admin/audit?page=1&limit=25` | 109.74 ms | **30.07 ms** | 123.81 ms | **31.12 ms** | 3.6x |
| `/api/health` (`next start` -> live Firestore) | 409.11 ms | **138.73 ms** | 433.43 ms | **162.95 ms** | 2.9x (`auth;dur=0.0`) |
| `/api/schemes` (`next start`) | 2.74 ms | **1.35 ms** | 3.84 ms | **1.70 ms** | 2.0x |

### 4.2 Lighthouse Mobile (`next start`) & First Load JS Bundles
| Page | Perf (Before -> After) | CLS (Before -> After) | TBT (Before -> After) | Main Thread (Before -> After) | First Load JS (Before -> After) |
|---|---:|---:|---:|---:|---:|
| `/` | 100 -> **100** | 0.029 -> **0.002** | 40 ms -> **10 ms** | 1,026 ms -> **637 ms** | 152 kB -> **147 kB** |
| `/login` | 100 -> **100** | 0 -> **0** | 10 ms -> **10 ms** | 681 ms -> 728 ms | 184 kB -> **136 kB** |
| `/dashboard` | 91 -> **91** | 0 -> **0** | 30 ms -> **30 ms** | 873 ms -> **711 ms** | 211 kB -> **196 kB** |
| `/dashboard/schemes` | — | — | — | — | 194 kB -> **134 kB** |
| `/dashboard/assessment` | — | — | — | — | 204 kB -> **140 kB** |
| `/dashboard/applications` | — | — | — | — | 203 kB -> **139 kB** |

Notes:
- Unauthenticated Lighthouse on `/dashboard` (`3.5 s` LCP) measures the client-side redirect to `/login?next=%2Fdashboard` over simulated slow 4G; Playwright QA-4 measured **authenticated `/dashboard` LCP = 568 ms**, theme toggle = **13.4–33.5 ms**, and **0 long tasks (>100 ms)** across dashboard navigation.
- QA-3 (2,000 ms artificial Redis delay): breaker tripped after 3 requests (`mock hits = 3`), capping warm `/api/health` at **135–149 ms** with **0 ms** Redis penalty when open.
