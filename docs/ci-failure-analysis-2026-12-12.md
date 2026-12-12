# CI / Release Failure Analysis — 2026-12-12

Repository: `shubhranshumohanty2005-art/AI-for-Bharat`
Failing SHA on `main`: `a4ed05bea8c4352f7b15fd1aadf5807634403f08` (commit `a4ed05b`, tag `v1.4.1`, tag `v1.4.2`, both pointing at the same commit)

## Summary of failed runs

| Run | Workflow | Trigger | Tag/Branch | SHA | Failing step | Error |
|-----|----------|---------|-----------|-----|--------------|-------|
| CI #171 (`48947423476`) | CI | push | `main` | `a4ed05b` | **Run TypeScript typecheck** | `tests/e2e/skeleton-coverage.spec.ts` TS errors (see below); `npm run typecheck` exits 1. Both Node 20 + Node 22 matrix legs fail. |
| Release #8 (`48947433721`) | Release | push tag | `v1.4.1` | `a4ed05b` | **Verify lint, typecheck, unit tests, and build** | `npm run typecheck` (inside verify) fails on `tests/e2e/skeleton-coverage.spec.ts`. `npm run lint` passes; typecheck exits 1 before `npm run test` / `npm run build`. |
| Release #9 (`48948296257`) | Release | push tag | `v1.4.2` | `a4ed05b` | **Verify lint, typecheck, unit tests, and build** | Same typecheck failure; retry against `v1.4.2` tag, which points at the same commit `a4ed05b`. |
| Release #10 (`48948396018`) | Release | push tag | `v1.4.2` | `a4ed05b` | **Verify lint, typecheck, unit tests, and build** | Same typecheck failure (retry). |
| Release #11 (`48948413146`) | Release | push tag | `v1.4.2` | `a4ed05b` | **Verify lint, typecheck, unit tests, and build** | Same typecheck failure (retry). |
| Release #12 (`48948448205`) | Release | push tag | `v1.4.2` | `a4ed05b` | **Verify lint, typecheck, unit tests, and build** | Same typecheck failure (retry). |
| Release #13 (`48948485702`) | Release | push tag | `v1.4.2` | `a4ed05b` | **Verify lint, typecheck, unit tests, and build** | Same typecheck failure (retry). |

Note: `v1.4.1` and `v1.4.2` were **both** pushed at commit `a4ed05b`, which never passed typecheck on `main`, so no release workflow could ever reach `gh release create`. Releases `v1.4.1` (Latest, created by hand) and `v1.4.2` (Draft, created by hand) already exist, which is why release publication must be idempotent.

## Exact typecheck errors (reproduced on a clean worktree of `a4ed05b` with `npm ci`, `npx tsc --noEmit`, Node + clean checkout; CI log `gh run view 48947423476 --log-failed` agrees)

```
tests/e2e/skeleton-coverage.spec.ts(51,9):  error TS2353: Object literal may only specify known properties, and 'timeout' does not exist in type '{ message?: string | undefined; }'.
tests/e2e/skeleton-coverage.spec.ts(52,10): error TS2339: Property 'toBeHidden' does not exist on type 'MakeMatchers<void, string, {}>'.
tests/e2e/skeleton-coverage.spec.ts(88,18): error TS2540: Cannot assign to 'matches' because it is a read-only property.
tests/e2e/skeleton-coverage.spec.ts(90,68): error TS2353: Object literal may only specify known properties, and 'target' does not exist in type 'MediaQueryListEventInit'.
tests/e2e/skeleton-coverage.spec.ts(115,38): error TS2554: Expected 1 arguments, but got 2.
```

### Root causes in `tests/e2e/skeleton-coverage.spec.ts` (added in commit `a4ed05b`, never typechecked; it used Vitest-style matchers in Playwright tests)

1. **L51** `expect(skeletonSelector, { timeout: 15000 })`. Playwright's `expect(value, message)` second argument is `{ message?: string }`, not `{ timeout }`. Timeout belongs on the assertion. Also `skeletonSelector` is a **string**, not a `Locator`.
2. **L52** `.toBeHidden(...)` called on `expect(string)`. `toBeHidden` exists on `LocatorAssertions`, not on matchers over a string. Correct target: `page.locator(skeletonSelector)`. Also `.toBeHidden({ timeout })` is a valid Playwright option once the matcher type checks.
3. **L88** `mediaQuery.matches = true`. `MediaQueryList.matches` is read-only; cannot assign. Replace by mocking `window.matchMedia` in `page.addInitScript`.
4. **L90** `new MediaQueryListEvent("change", { target: mediaQuery })`. `target` is not in `MediaQueryListEventInit`. Replace event dispatching by returning `matches: true` from a mocked `window.matchMedia`.
5. **L115** `expect(x).toBe(true, message)`. Playwright's `toBe(expected)` takes one argument. The message is the **second argument to `expect`**, i.e. `expect(value, message).toBe(true)`.

Additional test correctness issues found while repairing (also fixed):

- `getSkeletonSelector()` returned classes `skeleton-form`, `skeleton-grid` which do not exist anywhere in the codebase (only `skeleton-block`, `skeleton-circle`, `skeleton-chart`, `skeleton-text`, `skeleton-card`, `skeleton-table`, `skeleton-list`); `skeleton-form`/`skeleton-grid` would never match.
- Login (`/login`, `/register`, `/officer/login`) pages render **no** skeleton; "skeleton visible on first load" for those routes cannot hold.
- `/`, `/dashboard`, `/officer`, `/admin` route skeletons are transient (`RouteSkeleton` + `loading.tsx` render during navigation; content renders immediately for client pages); first-paint skeleton assertions on those routes are flaky.
- "skeleton respects prefers-reduced-motion" checked `document.documentElement.classList.contains("reduced-motion")`, a class nothing in the app ever adds. Real mechanism is `@media (prefers-reduced-motion: reduce) { .skeleton-block { animation: none !important; ... } }` in `app/globals.css`. Replaced with `page.emulateMedia({ reducedMotion: "reduce" })` + computed `animationName === "none"`.
- `@ts-ignore` / `@ts-expect-error` are not permitted; typecheck errors are fixed, not suppressed.

## Checks performed against hypotheses from triage

- **(a) leftover typecheck/lint errors**: typecheck errors confirmed on clean `a4ed05b`; lint passes. Fixed by correcting the test file (no checks disabled). `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` all exit 0 on the repair branch.
- **(b) `npm ci` out of sync (package-lock + npm `overrides`)**: **disproven.** `npm ci` succeeds on a clean worktree of `a4ed05b`; `package-lock.json` and `package.json` `overrides` are in sync. `package-lock.json` need not be regenerated.
- **(c) `gh release create` for a tag whose release already exists**: `v1.4.1` release exists (Latest, created by hand); `v1.4.2` release exists (Draft, created by hand); failed runs never reached publication because typecheck failed first. Release workflow rewritten to be idempotent: `gh release view "$TAG" || gh release create ...`, `gh release upload --clobber` if it exists. No tags or releases were deleted.
- **(d) missing `permissions: contents: write`**: Release workflow already had `permissions: contents: write`. Retained. `GH_TOKEN` passed to `gh` replaces `softprops/action-gh-release`.
- **(e) same tag triggering repeated runs**: observed (Release #9–#13 all retried `v1.4.2`, Release #8 retried `v1.4.1`, all on the same `a4ed05b`, because typecheck blocked publication; v1.4.1/v1.4.2 both point at `a4ed05b` which has no passing commit). Added `concurrency: group: release-${{ github.ref }}, cancel-in-progress: false`. Old failed runs were not re-run; `v1.4.2` is marked superseded and not latest; `v1.4.1` already Latest pointing at `a4ed05b`, which will not contain the fix — `v1.4.3` is the corrected release.

## Workflow repair applied on branch `fix/ci-release-pipeline`

`.github/workflows/release.yml`:

- `on.push.tags: ["v*.*.*"]`, `permissions.contents: write`, `concurrency: release-${{ github.ref }}` (`cancel-in-progress: false`).
- Verify `lint`, `typecheck`, `test`, `build` before publishing.
- Build `git archive` source zip.
- Idempotent publish via `gh` CLI (`gh release view` → `gh release upload --clobber` or `gh release create --generate-notes`), replacing `softprops/action-gh-release`. No checks disabled.

`tests/e2e/skeleton-coverage.spec.ts` rewritten to correctly target skeleton kit `data-testid` selectors (`skeleton-block`, `skeleton-circle`, `skeleton-chart`); correct Playwright matcher usage; correct reduced-motion test; route test checks HTTP status + zero console errors instead of checking nonexistent classes; typecheck-broken matchers replaced; screenshots preserved. Stable `data-testid` attributes added to `Skeleton`, `SkeletonCircle`, `SkeletonChart`. Unit tests added `tests/unit/skeleton.test.tsx`.
