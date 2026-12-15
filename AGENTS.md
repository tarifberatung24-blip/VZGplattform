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
>
> **Diagnostics:** `GET /api/admin/status` with `Authorization: Bearer $HORIZON_ADMIN_STATUS_TOKEN` shows the deployed commit, build mode, gate states, which keys are set (names only) and whether the agent-runs tables exist; it returns 404 until that token is set on the host.

> **Design + backend rule for every new feature, page or window (owner, 2026-12-15):**
> - Build it inside the glassy HORIZON workspace: render under `components/finance/workspace-shell.tsx`
>   (`.horizon-light` tokens, `GlassySidebar`) and use the primitives from `components/ui/desk.tsx`
>   (`GlassCard`, `glassSurface`, `AccentCard`, `StatCard`, `Badge`, `PillButton`, `Desk*`). No new card style,
>   palette, hex colours or layout. Details: `docs/agent-playbook/ui-design.md`.
> - Reuse the backend behind that dashboard: Supabase server client + RLS (`lib/supabase/server`,
>   `ensureHousehold`), owner-scoped server actions, the case engine (`lib/horizon/case`), intake/scanner
>   (`lib/horizon/intake`), `lib/navigation/service-catalog.ts`, and the chat context (`lib/horizon/ai`).
>   Do not add a parallel API, store or table for something that already exists.
> - Every new function must also be reachable from the AI chat (an entry in the service catalog and a chat start/handoff).

# HORIZON-Platform — Founder Fast-Shipping Mode

This repository is in rapid-build mode until the owner changes this instruction.

> **Rule order (read this first).** When two rules disagree, the first one wins:
> 1. The owner's explicit instruction in the current task or chat.
> 2. `docs/agent-playbook/hard-rules.md` (secrets, production database, branch protection, restricted files, honesty).
> 3. The rest of the playbook and the "Fast-Shipping" sections below.
>
> "Fast shipping" means: no extra approval ceremonies, no waiting for optional CI or reviews, start immediately.
> It never means: skip the five checks, push to `main`, apply a migration, or touch secrets.

## Agent playbook — read before coding

> **За собственика (BG):**
> - Тук и в `docs/agent-playbook/` са записани уроците на по-силните агенти от реалните прегледи (PR #289–#297).
> - Съдържат твърдите правила, точните команди за проверка, работата в отделен worktree и честите грешки.
> - OpenCode, Cline (през `.clinerules/`), Claude и Copilot четат `AGENTS.md` автоматично; на Hermes и ChatGPT трябва да се каже да го прочетат.
> - След всеки merge с нов урок добавяй урока в playbook-а по шаблона в `docs/agent-playbook/README.md`.

Lessons learned by the reviewing agents are stored in [`docs/agent-playbook/`](docs/agent-playbook/README.md). Read the matching file before you start. Building a feature: [`feature-checklist.md`](docs/agent-playbook/feature-checklist.md). Database change: [`migrations.md`](docs/agent-playbook/migrations.md). Organizations/workers: [`tenant-and-agency-model.md`](docs/agent-playbook/tenant-and-agency-model.md). AI on a user's document: [`ai-features-letter-explainer.md`](docs/agent-playbook/ai-features-letter-explainer.md).

### Verify before opening any PR (paste the real output)
```bash
pnpm typecheck        # tsc --noEmit
pnpm lint             # eslint .
pnpm test             # vitest + node --test
pnpm build
pnpm i18n:check       # de/bg key parity
```

### Hard rules (full list: [`docs/agent-playbook/hard-rules.md`](docs/agent-playbook/hard-rules.md))
- Never apply production migrations or run ad-hoc SQL. Write migration files only; the owner applies them via `.github/workflows/horizon-apply-migration.yml`.
- Never change secrets, branch protection or the Fly production app/service. Never commit credentials, test reports or conflict markers.
- Do not change lockfiles or the package manager, and add no dependency without need.
- Do not edit `proxy.ts`, `supabase/**`, `.github/workflows/**`, legal pages or admin unless the task says so.
- Authorize on the server; never let a user grant themselves organization membership.
- Never claim a check passed unless you ran it.

### Branch workflow for coding agents
Work in a **separate git worktree** created from a fresh `origin/main` on your own branch, push the branch and open a PR to `main`. Do not switch branches in a folder another agent is using. Recipe: [`docs/agent-playbook/workflow-for-weak-agents.md`](docs/agent-playbook/workflow-for-weak-agents.md). (Coding agents such as OpenCode, Cline, Hermes and ChatGPT push a separate branch; the reviewing agent checks and merges it.)

### Definition of Done
- The requested user-visible result works; scope respected; restricted files untouched.
- `typecheck`, `lint`, `test`, `build`, `i18n:check` run and green, output pasted in the PR.
- de/bg texts updated together, no German on Bulgarian pages.
- New lessons added to `docs/agent-playbook/`.

## Current source of truth and phase-context compatibility

- Current operational source of truth is the running code plus `AGENTS.md`, `docs/REPO_MAP.md`, `.github/copilot-instructions.md`, and `CLAUDE.md`.
- `docs/HORIZON_CONSTITUTION.md`, `docs/HORIZON_MASTER_MAP.md`, and `docs/HORIZON_BUILD_LEDGER.md` are retained only as legacy inputs for the optional `scripts/horizon-context.mjs` loader. Their old hosting, baseline, phase, status, and approval entries are historical context, not current instructions or gates.
- Verify every capability, route, deployment, migration, and approval state against current code and the relevant live workflow before acting.
- `AGENTS.md` governs day-to-day repository execution and follows the owner's current Fast-Shipping instruction.
- Phase IDs P0–P17 are historical/navigation references unless the owner explicitly assigns a phase. They do not prevent work on another requested feature.
- Do not require a separate architecture review, Code Owner review, full-suite CI, or a new approval workflow for ordinary code and documentation changes.
- Use only the checks relevant to the specific change. The manually triggered Optional CI is available when useful; it is not an automatic merge requirement.
- Preserve live authentication, tenant/data isolation, secret storage, worker consent provenance, and explicit user approval for external or destructive production actions. These are runtime correctness boundaries, not process gates.
- Never claim unrun tests, live checks, migrations, or deployments succeeded. Report what actually ran and what remains unverified.

## Priority
- Build a working, monetizable HORIZON product first. Do not spend the owner's time on optional hardening, process ceremony, or architecture paperwork.
- The owner's explicit task is authorization to implement it. Do not ask for repeated approval or repeat completed setup steps.
- Respond to the owner in Bulgarian. Keep updates short, concrete, and result-first.

## Execution rules
- Start implementation immediately. Read only the files and context needed for the task; the Constitution, Master Map, Build Ledger, context loaders, audits, and research documents are references, not mandatory gates.
- Do not impose phase sequencing, security reviews, dependency reviews, CI waits, separate approvals for ordinary code/configuration changes, or extra environment-secret setup. Coding agents still always work on their own branch and open a PR; the reviewing agent merges it.
- Do not stop at a draft, handoff, or newly created PR. Finish the implementation on the branch and make the PR mergeable; the reviewing agent merges it. Do not hand routine merge/submit work back to the owner.
- Do not wait for Devin Review, Code Owner review, or Optional CI as a default step. Treat them as blockers only when GitHub's active branch-protection settings explicitly require them.
- Run only fast, relevant checks when useful. A failed or unavailable optional check must not stop unrelated implementation. State exactly what was and was not checked.
- Prefer existing integrations, secrets, database objects, and working code. Do not create duplicate systems or ask the owner to repeat completed configuration.
- Preserve working functionality and implement complete user journeys rather than adding empty scaffolding.

## Product and data foundations
- Keep the product identity distinct: Tarifberater24 (legal entity), VZG CONSULT (expert brand), HORIZON by VZG (product), and the GitHub repository `tarifberatung24-blip/Horizon-Platform`. The package/Fly app identifier `vzgplattform` is an infrastructure name, not the repository name.
- Reuse the canonical `public.cases` model and existing organization model; do not create parallel user, tenant, document, or case systems.
- Keep credentials server-side. Never commit, print, or expose tokens, passwords, private keys, or customer data.
- Keep user authentication, server-side authorization, tenant/owner data boundaries, Supabase RLS, and private storage working for personal or business data. These are runtime product foundations, not approval workflows or reasons to delay unrelated development.
- Keep required privacy, consent, retention, and legal disclosures accurate for the data and services actually processed. Do not make unsupported legal/compliance claims.
- External actions such as submitting documents, signing, changing contracts, placing orders, or making payments require the relevant user's authorization.

## Production operations
- The owner may directly authorize a production migration or deployment in chat. Do not invent additional approval stages, duplicate Environment secrets, or require a separate PR for that authorization.
- Coding agents never apply a production migration (they only write the file). The reviewing agent triggers it only when the owner explicitly says so in chat, only through `.github/workflows/horizon-apply-migration.yml`, one migration per run, first pending file first, never through Supabase MCP or ad-hoc SQL. Procedure: [`docs/agent-playbook/migrations.md`](docs/agent-playbook/migrations.md). Report the exact migration and result.
- Do not delete production data or perform irreversible schema changes unless the owner explicitly requests that specific destructive action. Never use an admin bypass or change branch protection.

## Reporting
- Report: what changed, where, whether it is deployed, and the one next action only when one is genuinely required.
- Never claim a feature, migration, test, or deployment succeeded unless it was verified.


## Task-specific documentation

- Read `.github/instructions/welcome-desk-integration.instructions.md` and `docs/horizon-manager-ui-spec.md` for Welcome Desk UI/integration work, then verify every claim against the current implementation.
- Use `docs/ops/FLY_DEPLOY.md` for the Fly production deploy procedure.
- Start navigation and module discovery with `docs/REPO_MAP.md`; do not use archived audits, old handoffs, or fixed review baselines as current state.

## Future ideas
If you notice a useful idea outside your current task, don't build it. Add one file
docs/ideas/YYYY-MM-DD-slug.md using docs/ideas/_TEMPLATE.md, committed to the branch
`brainstorming-ideas` (not to your feature branch). Then continue your task.
