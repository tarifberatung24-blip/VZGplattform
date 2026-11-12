---
name: horizon-release-gate
description: Run the final quality gate for a focused HORIZON change and produce an auditable handoff. Use before calling a focused change ready for review, merge, or deployment.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use before calling a focused change ready for review, merge, or deployment.

## When not to use

- Mid-implementation checks — run `tsc`, `eslint`, and the tests directly.

Run the applicable checks in order: `git diff --check`, `pnpm exec tsc --noEmit`, `pnpm lint`, focused tests, full tests, and `pnpm build`.
Record commands that were not run and why. Distinguish PASS, FAIL, and BLOCKED; do not convert missing cloud credentials into success.
Review changed files for scope, secrets, user-data exposure, untranslated strings, missing states, and approval bypasses.
Produce the repository handoff fields: TASK, STATUS, FILES CHANGED, COMMIT, TYPECHECK, BUILD, TESTS, DEPLOYMENT, HTTP CHECK, BLOCKERS, NOT IMPLEMENTED, NEXT RECOMMENDED STEP.
Do not merge, push, deploy, alter schema, or change infrastructure without explicit owner approval.

## Gotchas

- `pnpm` is not on `PATH` in this sandbox even though the repo uses it. Run the checks through the local
  binaries: `./node_modules/.bin/tsc --noEmit`, `./node_modules/.bin/eslint .`,
  `./node_modules/.bin/vitest run --exclude 'scripts/**' --exclude 'ops-console/**'`,
  `./node_modules/.bin/next build`. The `i18n:*` scripts are plain `node scripts/i18n-*.mjs`.
- The sandbox injects `NEXT_PUBLIC_SUPABASE_URL`, which makes `lib/documents/validation.test.ts`
  ("rejects a missing URL") fail for an unrelated reason. Run `env -u NEXT_PUBLIC_SUPABASE_URL` before
  `vitest`/`next start` for a truthful local result; do not report that failure as a code defect.
- `ops-console/test/guard.test.mjs` and `scripts/**/*.test.mjs` run under `node --test`, not `vitest`;
  the project's `test` script chains both runners.
- A new PR is created as a **draft**. `PATCH /pulls/{n}` with `{"draft": false}` is ignored; call the
  GraphQL `markPullRequestReadyForReview` mutation with the PR `node_id` before merging.
- `pkill -f "next start"` misses the running server — the process is named `next-server`.
- Adding any `app/api/**` route makes `lib/admin/api-catalog.generated.ts` stale. Run
  `node scripts/api-catalog.mjs` and keep `node --test scripts/api-catalog.test.mjs` green, or CI fails.
