# Agent playbook (read first)

Read `/AGENTS.md` (section "Agent playbook — read before coding") and
`/docs/agent-playbook/README.md` before planning or changing code.

Rule order: owner's instruction, then `docs/agent-playbook/hard-rules.md`, then everything else.
Building a feature? Follow `docs/agent-playbook/feature-checklist.md`. Database change? `docs/agent-playbook/migrations.md`.

Top hard rules:
1. Never apply production migrations or run ad-hoc SQL. Write migration files only; they are applied only through `.github/workflows/horizon-apply-migration.yml` after the owner says so (one per run, first pending first). Never through Supabase MCP.
2. Never change secrets, branch protection or the Render plan. Never commit credentials, test reports (`playwright-report/`, `test-results/`) or conflict markers.
3. Do not change lockfiles (`pnpm-lock.yaml`, `package-lock.json`) or the package manager; add no dependency without need.
4. Do not edit `proxy.ts`, `supabase/**`, `.github/workflows/**`, legal pages or admin unless the task says so. New public sub-routes 404 unless allow-listed in `proxy.ts`; prefer `?view=` views.
5. Work in a separate git worktree from a fresh `origin/main` on your own branch; push the branch and open a PR. Never switch branches in a folder another agent uses.
6. Before the PR run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run i18n:check` and paste the real output. Never say "complete" without proof.
7. de/bg texts are updated together; no German words on Bulgarian pages.
8. Authorize on the server; users never grant themselves organization membership.
