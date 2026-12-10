# Step-by-step workflow for coding agents

Follow these steps in order for every task.

## 1. Start from a fresh `origin/main` in a separate worktree
Other agents may be working in the same Codespace folder. Do **not** run `git checkout` or
`git switch` in a folder someone else uses. Create your own folder:

```bash
git fetch origin
git worktree add ../vzg-<task> -b <type>/<short-name> origin/main
cd ../vzg-<task>
pnpm install --frozen-lockfile    # or npm ci; do not commit lockfile changes
```

## 2. Read the rules
- Root [`AGENTS.md`](../../AGENTS.md) and [hard-rules.md](hard-rules.md).
- The playbook file for your area (see [README.md](README.md)).

## 3. Understand before editing
- Find the files involved and read them. Use `rg`/`grep` to find all usages of anything you
  change.
- Write a short plan: files to change, files you will not touch, how you will verify.

## 4. Keep the scope small
- Change only what the task asks. Do not refactor, rename or "clean up" unrelated code.
- Do not touch `proxy.ts`, `supabase/migrations/**`, `.github/workflows/**`, legal pages,
  admin or lockfiles unless the task says so.

## 5. Implement, then verify
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run i18n:check
git status                       # no stray files, no conflict markers, no reports
git diff --stat origin/main      # only files that belong to the task
```

## 6. Push the branch and open a PR
```bash
git push -u origin <type>/<short-name>
```
Open a pull request to `main` using `.github/pull_request_template.md`. Include:
- what changed and why (user-visible result);
- the list of changed files;
- the **pasted output** of the checks above;
- what was not verified (for example "dashboard needs login, not checked").

## 7. When unsure, stop and report
If the task is ambiguous, a check fails for a reason you do not understand, or a fix would
need a restricted file, stop and describe the problem. Do not guess, do not invent data or
numbers, and do not claim success without proof.
