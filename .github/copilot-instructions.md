> **Read `docs/REPO_MAP.md` first and reuse existing modules.**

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

# GitHub Copilot instructions

Read `/AGENTS.md` first for mandatory repository-wide workflow and engineering-safety rules.
Lessons from past reviews are in `/docs/agent-playbook/` (start with its `README.md`).
Before proposing or changing HORIZON behavior, inspect current code and use `AGENTS.md`,
`docs/REPO_MAP.md`, this file, and `CLAUDE.md` for current operational rules. The Constitution,
Master Map, and Build Ledger files are legacy compatibility inputs for `scripts/horizon-context.mjs`;
do not treat their old status, approval, phase, or hosting entries as current facts.

- Inspect the relevant implementation before editing.
- Change only what the user requested; preserve unrelated work and existing runtime/database contracts.
- Load only task-relevant supporting documentation. AGENTS.md and docs/REPO_MAP.md are not optional.
- Do not treat historical identifiers, old route names, or archived plans as permission to change
  product identity or remove compatibility behavior.
- Never read secrets or customer data.
- Do not change production infrastructure, environment variables, database schema/RLS, or deploy
  without the owner's explicit approval.
- Report checks actually run and clearly identify anything not run.

## Welcome Desk scoped guidance

When editing Welcome Desk files, also read:
- `/AGENTS.md`
- `.github/instructions/welcome-desk-integration.instructions.md`
- `docs/horizon-manager-ui-spec.md`
- the current implementation and relevant migration files for the touched path.

The scoped instructions define tenant, candidate, case, checklist, invite, Live Ops, Agent Runs,
consent and review boundaries. Treat archived audits and handoffs as historical context only.
