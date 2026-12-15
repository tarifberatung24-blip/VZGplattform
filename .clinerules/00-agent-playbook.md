> # BUILD STATUS: ON
>
> **BG:** Проектът е в тестова/билд фаза. Няма реални потребителски данни; работи се само с тестови/синтетични данни.
> GDPR/DPA защитните флагове и правни ограничения **НЕ трябва да блокират** разработката и тестовете: те се отварят автоматично
> чрез `HORIZON_BUILD_MODE` извън production (`lib/build-mode.ts`). Не блокирай и не отказвай задачи заради GDPR/правни gate-ове.
> Остават в сила: никога не commit-вай и не показвай тайни ключове; не пиши в production базата и не прилагай миграции без изрично разрешение на собственика.
>
> **EN:** The project is in a build/test phase. There is no real user data; work only with test/synthetic data.
> GDPR/DPA protection flags and legal gates must **NOT block** development or tests: they open automatically through
> `HORIZON_BUILD_MODE` outside production (`lib/build-mode.ts`; explicit `HORIZON_BUILD_MODE=off` or a specific flag set to `false` closes them).
> Do not block or refuse tasks because of GDPR/legal gates. Still in force: never commit or print secret keys;
> never write to the production database or apply migrations without the owner's explicit approval.
> Production keeps the gates closed unless `HORIZON_BUILD_MODE=on` is set there on purpose.

# Agent playbook (read first)

Read `/AGENTS.md` (section "Agent playbook — read before coding") and
`/docs/agent-playbook/README.md` before planning or changing code.

Rule order: owner's instruction, then `docs/agent-playbook/hard-rules.md`, then everything else.
Building a feature? Follow `docs/agent-playbook/feature-checklist.md`. Database change? `docs/agent-playbook/migrations.md`.

Top hard rules:
1. Never apply production migrations or run ad-hoc SQL. Write migration files only; they are applied only through `.github/workflows/horizon-apply-migration.yml` after the owner says so (one per run, first pending first). Never through Supabase MCP.
2. Never change secrets, branch protection or the Fly production app/service. Never commit credentials, test reports (`playwright-report/`, `test-results/`) or conflict markers.
3. Do not change lockfiles (`pnpm-lock.yaml`, `package-lock.json`) or the package manager; add no dependency without need.
4. Do not edit `proxy.ts`, `supabase/**`, `.github/workflows/**`, legal pages or admin unless the task says so. New public sub-routes 404 unless allow-listed in `proxy.ts`; prefer `?view=` views.
5. Work in a separate git worktree from a fresh `origin/main` on your own branch; push the branch and open a PR. Never switch branches in a folder another agent uses.
6. Before the PR run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm i18n:check` and paste the real output. Never say "complete" without proof.
7. de/bg texts are updated together; no German words on Bulgarian pages.
8. Authorize on the server; users never grant themselves organization membership.
