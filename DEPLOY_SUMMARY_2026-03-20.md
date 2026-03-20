# Deploy Summary - March 20, 2026

This summary captures the workspace state that was deployed to Firebase project `jm505-5bf10` on March 20, 2026.

## What was deployed

- Firebase Hosting from `dist/`
- Firestore rules from `firestore.rules`
- Firestore indexes from `firestore.indexes.json`
- Cloud Functions from `functions/`

## Verification completed before deploy

- Frontend production build completed successfully with Vite
- Cloud Functions TypeScript build completed successfully
- Full Firebase deploy completed after retrying one scheduled function

## Deploy notes

- Initial full deploy hit a temporary Cloud Scheduler update error for `syncTikTokOrdersScheduled`
- Retrying `syncTikTokOrdersScheduled` by itself succeeded
- Firebase then reported the deploy as complete for project `jm505-5bf10`

## Important findings after deploy

- This workspace did not contain a `.git` directory when checked on March 20, 2026
- Because local Git history was missing, the exact delta from the previous deploy could not be reconstructed from this machine
- `firebase.json` had Cloud Functions pinned to `nodejs20`, which Firebase warned is approaching deprecation
- `.github/workflows/deploy.yml` was pointing at a different Firebase project (`pos-for-electronic-shops`) and an older Node runtime

## Stabilization updates made after deploy

- Updated Cloud Functions runtime in `firebase.json` from `nodejs20` to `nodejs22`
- Updated `functions/package.json` engines from Node `20` to `22`
- Updated Functions dependencies:
- `firebase-functions` to `^7.2.2`
- `firebase-admin` to `^13.7.0`
- Updated GitHub Actions deploy workflow to use Node `22`
- Updated GitHub Actions deploy workflow project ID to `jm505-5bf10`
- Tightened `.gitignore` to keep local Firebase state, backups, `.env.production`, and DMG artifacts out of version control

## Remaining follow-up items

- Initialize local Git tracking for this workspace and add a remote if you want history synced off-machine
- Review large frontend bundle size before the next release
- Consider a focused cleanup of unused or legacy Cloud Functions source files that are not part of the active deployment entrypoint

## Security audit follow-up

- Ran `npm audit` in `functions/`
- Applied safe non-breaking fixes with `npm audit fix`
- Resolved the direct high-severity `axios` advisory by updating to `1.13.6`
- Resolved the low-severity `qs` advisory by updating to `6.14.2`
- Rebuilt Cloud Functions successfully after the update
- Remaining advisories: 9 low-severity transitive findings under nested Google packages used by `firebase-admin`
- npm only proposes `npm audit fix --force` by downgrading `firebase-admin` to `10.3.0` and `firebase-functions` to `4.9.0`, which is a breaking and backwards move, so that fix path was intentionally not applied

## Git tracking status after stabilization

- Local Git repository initialized on branch `main`
- Baseline commit created: `a620e3a chore: capture post-deploy baseline`
- No Git remote is configured yet
