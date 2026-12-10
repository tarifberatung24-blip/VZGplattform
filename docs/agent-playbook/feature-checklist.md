# Build a feature end to end: checklist

Use this for every feature or fix. Tick the boxes in order. Do not skip a box.

## 1. Plan (5 lines, before coding)
- [ ] What does the user see after my change? (one sentence)
- [ ] Which files will I change? Which will I **not** touch (`proxy.ts`, `supabase/**`, workflows)?
- [ ] Which existing code does it reuse? (`components/ui/desk.tsx`, `lib/welcome-desk/*`, `lib/rate-limit-durable.ts`)
- [ ] Is a new route needed? If yes use `?view=` on an allowed page ([routing-and-proxy.md](routing-and-proxy.md)).
- [ ] Is a migration needed? Only write the file ([migrations.md](migrations.md)).

## 2. Small diff
- [ ] Separate worktree from fresh `origin/main` ([workflow-for-weak-agents.md](workflow-for-weak-agents.md)).
- [ ] Put logic in a pure function in `lib/…` (easy to test); keep route and component thin.
- [ ] No new dependency, no lockfile change, no unrelated refactor.
- [ ] Before removing or renaming an export: `grep -rn "<name>" app components lib`.

## 3. Tests (write them with the code)
- [ ] Unit tests for the pure logic, including bad input (`null`, empty, wrong type).
- [ ] For every API route: **401** (anonymous), **403** (wrong user / wrong role), **429** (rate limit),
      **400** (bad body), the success case, and the "not configured / backend down" case.
- [ ] Mock every `server-only` import in route tests (`vi.mock`).
- [ ] A new route under `app/api`? Run `node scripts/api-catalog.mjs` and commit
      `lib/admin/api-catalog.generated.ts`.
- [ ] Example to copy: `app/api/documents/explain/route.test.ts`.

## 4. Texts
- [ ] Every new user-visible string in **both** `messages/de.json` and `messages/bg.json`
      ([i18n.md](i18n.md)). Bulgarian pages contain no German UI words.

## 5. Run all five checks and keep the output
```bash
npm run typecheck && npm run lint && npm test && npm run build && npm run i18n:check
```
- [ ] All green? Paste the last lines. A check you did not run is "not run", never "passed".
- [ ] `git status` and `git diff --stat origin/main`: only task files, no reports, no conflict markers.

## 6. PR, merge, verify
- [ ] Push the branch, open the PR to `main` with: what changed, files, pasted check output, what was not verified.
- [ ] The reviewing agent merges (squash). A coding agent does not merge its own PR.
- [ ] After the merge, Render deploys `main`. Open `https://vzgplattform.onrender.com/api/health` and
      compare the revision with the merge commit. A Free plan can take several minutes; check again.
- [ ] Open the changed page on the live site (status 200, no error page).

## 7. Leave a lesson
- [ ] New mistake or pattern found? Add it to the matching file in `docs/agent-playbook/` using the
      template in [README.md](README.md).
