## Summary

Describe what this PR changes and why.

Related issue: Closes #

## Type of Change

- [ ] Bug fix
- [ ] Feature / enhancement
- [ ] Security / Firestore rules / Auth
- [ ] Documentation / CI / Maintenance

## Verification Checklist

- [ ] `npm run lint` passes with 0 errors/warnings
- [ ] `npm run typecheck` passes with 0 errors
- [ ] `npm run test` (Vitest unit tests) passes
- [ ] `firebase emulators:exec --project ai-for-bharat-8dee3 "npm run test:rules"` passes (when touching `firestore.rules` / `store.ts`)
- [ ] `npm run build` succeeds
- [ ] Zero secrets (`.env*`, `*service-account*.json`, API keys) staged or committed
- [ ] `README.md` / `CHANGELOG.md` / `docs/*` updated if behavior or env changed
