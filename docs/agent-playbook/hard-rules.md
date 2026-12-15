# Hard rules

**Precedence:** this file wins over any speed or "fast shipping" wording in `AGENTS.md` or in a task.
A task never allows you to break a rule here unless the owner names that exact action in chat.

These apply to every agent and every task. If a task seems to require breaking one, stop
and report instead.

## Production and infrastructure
- **Never apply production migrations and never run ad-hoc SQL** against the production
  database (including via Supabase MCP). You may *write* a migration file under
  `supabase/migrations/`; the owner applies it through the approval-gated workflow
  `.github/workflows/horizon-apply-migration.yml` (dry run with `apply=false`, then
  `apply=true`). Full procedure and who may do what: [migrations.md](migrations.md). The workflow applies one
  migration per run, the first pending one, and has no backup step: do not trigger it yourself.
- Never delete production data or make irreversible schema changes.
- Never change secrets, environment variables, branch protection, GitHub rulesets or the
  Fly production app/service.

## Secrets and repo hygiene
- Never commit, print or paste credentials, tokens, passwords, API keys or customer data.
  Test accounts come from environment variables / repository secrets only (see
  [`e2e/README.md`](../../e2e/README.md)). Lesson: Cline's `test/e2e-mvp` branch had
  hardcoded default credentials in its `e2e.yml` (replaced by PR #293).
- Never commit unresolved conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`).
- Never commit generated output such as `playwright-report/`, `test-results/`, `.next/`.
- Before pushing, run `git status` and `git diff --stat origin/main` and remove every file
  that is not part of your task.

## Dependencies and lockfiles
- Do not change the package manager and do not commit lockfile changes unless your task
  adds a dependency. Both `pnpm-lock.yaml` and `package-lock.json` are tracked (open item
  L6, owner's decision); CI installs with `pnpm install --frozen-lockfile`.
- Do not add a new dependency without a real need. Check `package.json` first: Playwright
  was already a devDependency, so PR #293 needed no new package.
- Do not run `npm audit fix` on your own; it can break packages.

## Restricted areas (do not edit unless the task explicitly says so)
- `proxy.ts` (route allow-list) — see [routing-and-proxy.md](routing-and-proxy.md).
- `supabase/migrations/**` and other `supabase/` database files.
- `.github/workflows/**`.
- Legal pages and legal copy: `app/[locale]/impressum`, `app/[locale]/datenschutz`,
  `app/[locale]/avv`, `app/[locale]/subprocessors`, `lib/legal-profile.ts`.
- Admin area (`app/[locale]/admin`, `components/admin`) and lockfiles.

## Honesty
- Never claim a check, test, build, migration or deploy passed unless you ran it. Paste the
  real output. "Task complete" without proof is not acceptable (lesson from PR #293).
