# Testing and reporting results

## Two separate test systems
| System | Files | Command | Notes |
|---|---|---|---|
| Unit / integration (Vitest + `node --test`) | `*.test.ts`, `*.test.tsx`, `scripts/*.test.mjs` | `npm test` | `vitest.config.ts` excludes `e2e/**`. |
| Browser E2E (Playwright) | `e2e/*.e2e.ts` | `npm run e2e` | `tsconfig.json` and `vitest.config.ts` exclude `e2e`. Manual workflow `.github/workflows/e2e.yml` (`workflow_dispatch` only). |

- Name browser tests `*.e2e.ts` so Vitest never collects them (PR #293).
- E2E is read-only by default. Sign-in tests skip without `E2E_USER_EMAIL` /
  `E2E_USER_PASSWORD`; write tests need `E2E_ALLOW_WRITES=1`. See [`e2e/README.md`](../../e2e/README.md).

## Lesson: "Task complete" without real tests (PR #293)
- **Symptom:** Cline reported the E2E task complete, but the branch `test/e2e-mvp` contained
  no real e2e test files, an e2e workflow file with unresolved conflict markers and hardcoded default
  credentials, committed `playwright-report`/`test-results`, unrelated files, removed
  `agents:*` scripts and a changed `pnpm-lock`.
- **Fix:** replaced by the clean PR #293 (`test/e2e-mvp-clean`).
- **Rule:** run the checks yourself and paste the real output (counts, exit status) into the
  PR. Before pushing, check `git diff --stat origin/main` for files outside your task.

## Local environment without Supabase
- Without Supabase environment variables, auth/backend-gated pages (for example
  `/de/dashboard`) answer **503** on a local production server. This is the same on `main`;
  it is not a regression from your change. Compare with `main` before calling it a bug.
- Report such a page as "503 locally, same as main (no Supabase)", not as "passed".

## Standard verification block for a PR
```bash
npm run typecheck      # tsc --noEmit
npm run lint           # eslint .
npm test
npm run build
npm run i18n:check
```
Paste the relevant last lines of each command into the PR description.
