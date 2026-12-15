> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# 00 — HORIZON PROJECT CONTROL CENTER
## INFRASTRUCTURE · SECRETS INDEX · REPOSITORY PATHS · AGENT ENTRY POINT

**Snapshot date:** 2026-12-09  
**Repository:** \`tarifberatung24-blip/VZGplattform\`  
**Checked \`main\` commit:** \`0c394e1df11a3dfd5d7bbb7550394b23d6891903\`  
**Purpose:** one fast orientation source for GrokBot and every code agent. This file is an index, not a new architecture or a security approval process.

---

## 0. START HERE — GROKBOT / CODE AGENTS

Read only these files first:

1. \`AGENTS.md\` — repository execution rules.
2. \`00_PROJECT_CONTROL_CENTER.md\` — this infrastructure and path index.
3. \`docs/GROKBOT_DASHBOARD_ROADMAP_BG.md\` — exact dashboard objective and implementation sequence.
4. \`docs/GROKBOT_FIRST_FIX_PATHS_BG.md\` — current defect register and exact file paths.

Then inspect only the files named for the task. Use \`docs/CODEBASE-MAP.md\` as a lookup index when needed; do not crawl the full repository or reread every architecture document.

**Immediate work target:** HORIZON platform Admin Dashboard at \`/{locale}/admin\`.  
**Separate existing product surface:** employer/HR Welcome Desk dashboard at \`/{locale}/welcome-desk/standort\`. Do not duplicate it or mix its data model into the platform Admin Dashboard.

## 1. CANONICAL PROJECT IDENTITY

| Layer | Canonical value |
|---|---|
| Legal entity | Tarifberater24 |
| Expert brand | VZG CONSULT |
| Product | HORIZON by VZG |
| Repository/codebase | VZGplattform |
| Primary branch | \`main\` |
| Languages | Bulgarian (\`bg\`, default) and German (\`de\`) |
| Primary market | Germany |

## 2. LIVE INFRASTRUCTURE MAP

| Service | Canonical location / identifier | Purpose |
|---|---|---|
| GitHub repository | https://github.com/tarifberatung24-blip/VZGplattform | Source of truth |
| Git remote | https://github.com/tarifberatung24-blip/VZGplattform.git | Clone/fetch |
| Production application | https://horizon-platform.de | HORIZON web application |
| Production health | https://horizon-platform.de/api/health | Deployment health endpoint |
| Supabase project | \`mteguzgbiuexmdcrqajj\` | Auth, PostgreSQL, Storage, RLS |
| Supabase region | \`eu-central-1\` (Frankfurt) | Production project region |
| Supabase dashboard | https://supabase.com/dashboard/project/mteguzgbiuexmdcrqajj | Project administration |
| Production database | Supabase PostgreSQL; last audit observed PostgreSQL 17.6.1 | Application data |

**Deployment path:** GitHub Actions \`fly-deploy\` (manual workflow) → Fly.io → \`https://horizon-platform.de\`. Confirm the live deployed revision from \`/api/health\` before assuming a recent commit is already in Production.

**Last audit snapshot:** the uploaded read-only report checked Production on 2026-12-08 at 22:35–22:50 Europe/Sofia. It reported deployed revision \`d4dfbf9\`, 0 organizations, and migration \`20261208100000\` still pending. That is a dated snapshot, not a fresh live query on 2026-12-09. Current GitHub \`main\` has moved to \`0c394e1\`.

**AWS / Hermes / Ollama:** these are external development/AI infrastructure in the wider working environment. The current repository's documented production web deployment is Fly.io + Supabase. Do not assume an AWS worker or local Hermes/Ollama endpoint is a mandatory production dependency unless a current code path or Fly environment explicitly uses it.

## 3. STACK AND WORKING COMMANDS

| Area | Current repository baseline |
|---|---|
| Runtime | Node.js \`>=22.13.0 <23.0.0\` |
| Package manager | pnpm \`10.34.9\` |
| App | Next.js \`16.3.3\`, React 19, TypeScript |
| UI | Tailwind CSS 4, Base UI/shadcn primitives, Lucide |
| Data/Auth | Supabase Auth, PostgreSQL, Storage, RLS |
| AI | Groq primary; optional OpenRouter, Cerebras, Hermes, Ollama and other OpenAI-compatible providers when configured |
| Hosting | Render |
| CI | GitHub Actions; full Optional CI is manually triggered |

Useful commands:

\`\`\`bash
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm i18n:verify
pnpm agents:check
pnpm agents:sync
\`\`\`

Only run checks relevant to the code being changed. A complete optional check is available from GitHub Actions → **Optional CI**; it is not a reason to block unrelated implementation.

## 4. IMPORTANT REPOSITORY PATHS

### Application and routing
- \`app/[locale]/[[...slug]]/page.tsx\` — localized catch-all for mapped application surfaces.
- \`app/[locale]/admin/**\` — existing admin routes.
- \`app/[locale]/welcome-desk/standort/page.tsx\` — employer dashboard entry.
- \`app/[locale]/dashboard/**\` and \`app/dashboard/**\` — customer dashboard surfaces.
- \`proxy.ts\` — locale redirects and legacy route handling.
- \`next.config.mjs\` — Next.js runtime configuration.

### Admin dashboard
- \`lib/admin/access.ts\` — \`getAdmin()\`, existing admin authorization.
- \`lib/admin/admin-emails.ts\` — admin email allow-list resolution.
- \`lib/admin/journey.ts\` — existing admin data reads and audit records.
- \`app/[locale]/admin/users/page.tsx\` — current admin user list.
- \`app/[locale]/admin/users/[id]/page.tsx\` — per-user journey.
- \`app/[locale]/admin/forum/page.tsx\` — forum moderation.
- \`app/[locale]/admin/editor/page.tsx\` — page editor.
- \`components/admin/**\` — existing admin UI.
- \`docs/HORIZON_ADMIN_DASHBOARD_PLAN.md\` — previous base44-style dashboard architecture plan.
- \`docs/GROKBOT_DASHBOARD_ROADMAP_BG.md\` — current build brief.

### Welcome Desk / B2B manager workspace
- \`components/welcome-desk/standort-panel.tsx\` — existing employer workspace composition.
- \`components/welcome-desk/manager/**\` — sidebar, overview, people, hiring, live operations and supporting components.
- \`docs/horizon-manager-ui-spec.md\` — manager UI and API contract.
- \`app/api/horizon/welcome-desk/**\` — Welcome Desk API.
- \`lib/welcome-desk/**\` — domain logic, authorization, invites, payroll and notifications.

### Core data and business logic
- \`lib/office/supabase/**\` — server-side Supabase clients.
- \`lib/horizon/agent-runs/**\` — durable agent-run engine and repository.
- \`lib/admin/**\` — platform admin access/data.
- \`lib/notifications/**\` and \`lib/welcome-desk/notifications.ts\` — notification delivery.
- \`app/api/leads/route.ts\` — public lead intake.
- \`app/api/horizon/cases/[id]/assistant/route.ts\` — case assistant request boundary.

### Database and migrations
- \`supabase/migrations/**\` — ordered SQL migrations.
- \`supabase/tests/**\` and \`tests/rls/**\` — database/RLS tests where present.
- \`scripts/ci/migration-dry-run.sh\` — disposable PostgreSQL migration validation.
- \`scripts/ci/plan-pending-migrations.mjs\` — ledger plan calculation.
- \`.github/workflows/horizon-apply-migration.yml\` — manual migration workflow.

### Build / CI / operations
- \`.github/workflows/ci.yml\` — Optional CI (manual dispatch).
- \`.github/workflows/horizon-agent-runs.yml\` — scheduled/dispatch agent-run worker.
- \`.github/workflows/notifications.yml\` — notification run.
- \`.github/workflows/affiliate-reconcile.yml\` — Awin reconciliation.
- \`.github/workflows/horizon-steward.yml\` — read-only System Steward.
- \`scripts/steward/**\` — monitor implementation.
- \`ops-console/**\` — local operator console.
- \`config/**\` — local AI routing configuration.

### Existing orientation documents
- \`AGENTS.md\` — operational rules.
- \`docs/CODEBASE-MAP.md\` — generated code navigation map.
- \`docs/HORIZON_CONSTITUTION.md\` — product and architecture invariants.
- \`docs/HORIZON_BUILD_LEDGER.md\` — implementation status reference.
- \`docs/HORIZON_MASTER_MAP.md\` — target architecture reference.

## 5. SECRETS AND ENVIRONMENT VARIABLES — INDEX ONLY

**Never place real values in Git, Markdown, prompts, screenshots, logs, or agent context.** The names, purpose, and storage location are what an agent needs. Retrieve values only from their existing secret store. Do not create duplicate secrets if a working secret already exists.

### 5.1 Runtime environment — Render / local \`.env.local\`

The canonical variable catalogue is \`.env.example\`. Current documented variables are grouped below.

| Group | Variable names |
|---|---|
| Supabase | \`NEXT_PUBLIC_SUPABASE_URL\`, \`NEXT_PUBLIC_SUPABASE_ANON_KEY\`, \`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY\` (alternative), \`SUPABASE_SECRET_KEY\` (server-only; legacy \`SUPABASE_SERVICE_ROLE_KEY\` fallback) |
| App URLs / auth | \`NEXT_PUBLIC_SITE_URL\`, \`NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL\` |
| AI primary / alternatives | \`GROQ_API_KEY\`, \`HORIZON_AI_ROUTING_PROVIDER\`, \`OPENROUTER_API_KEY\`, \`OPENROUTER_MODEL\`, \`CEREBRAS_API_KEY\`, \`CEREBRAS_MODEL\`, \`AI_ALLOW_CLOUD_FALLBACK\` |
| Optional AI endpoints | \`HORIZON_HERMES_BASE_URL\`, \`HORIZON_HERMES_API_KEY\`, \`HORIZON_HERMES_MODEL\`, \`HORIZON_AI_FALLBACK_PROVIDER\`, \`HORIZON_OLLAMA_BASE_URL\`, \`HORIZON_OLLAMA_API_KEY\`, \`HORIZON_OLLAMA_MODEL\`, \`HORIZON_OPENAI_BASE_URL\`, \`OPENAI_API_KEY\`, \`OPENAI_MODEL\`, \`HORIZON_ANTHROPIC_BASE_URL\`, \`ANTHROPIC_API_KEY\`, \`ANTHROPIC_MODEL\`, \`HORIZON_LM_STUDIO_BASE_URL\`, \`HORIZON_LM_STUDIO_API_KEY\`, \`HORIZON_LM_STUDIO_MODEL\`, \`HORIZON_VLLM_BASE_URL\`, \`HORIZON_VLLM_API_KEY\`, \`HORIZON_VLLM_MODEL\`, \`AI_GATEWAY_BASE_URL\`, \`AI_GATEWAY_API_KEY\`, \`AI_GATEWAY_MODEL\` |
| Automation | \`AUTOMATION_WEBHOOK_URL\`, \`AUTOMATION_WEBHOOK_SECRET\` |
| Affiliate | \`AFFILIATE_OPERATOR_SECRET\`, \`AFFILIATE_ENERGY_SUBID_PARAM\`, \`AFFILIATE_KFZ_SUBID_PARAM\`, \`AFFILIATE_BUSINESS_INSURANCE_SUBID_PARAM\`, \`AFFILIATE_CREDIT_SUBID_PARAM\`, \`AWIN_PUBLISHER_ID\`, \`AWIN_API_TOKEN\` |
| SMTP / Gmail | \`HORIZON_SMTP_HOST\`, \`HORIZON_SMTP_PORT\`, \`HORIZON_SMTP_USER\`, \`HORIZON_SMTP_PASSWORD\`, \`HORIZON_SMTP_FROM\`, \`HORIZON_GOOGLE_CLIENT_ID\`, \`HORIZON_GOOGLE_CLIENT_SECRET\`, \`HORIZON_GOOGLE_REDIRECT_URI\`, \`HORIZON_EMAIL_TOKEN_ENCRYPTION_KEY\` |
| Scheduled / agent jobs | \`NOTIFICATIONS_CRON_SECRET\`, \`AGENT_RUNS_WORKER_SECRET\` |
| Admin / UI | \`EDITOR_ADMIN_EMAILS\`, \`NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS\` |
| AI credential vault (optional) | \`HORIZON_AI_CREDENTIAL_ACTIVE_KEY_ID\`, \`HORIZON_AI_CREDENTIAL_KEYRING\` |
| Connector vault (optional) | \`HORIZON_CONNECTOR_ACTIVE_KEY_ID\`, \`HORIZON_CONNECTOR_KEYRING\` |
| Lead notification (optional) | \`LEAD_NOTIFY_EMAIL\` |

Some optional values appear commented in \`.env.example\`; a variable being documented does not prove it is configured in Render. For the authoritative description and defaults, open \`.env.example\`.

### 5.2 GitHub Actions secrets and environments

Current \`main\` workflow references:

| Workflow | Secret name expected | Location / purpose |
|---|---|---|
| \`.github/workflows/horizon-apply-migration.yml\` | \`VZG_DB_PASSWORD\` | GitHub Repository Secret; PostgreSQL password used with the hard-coded Supabase Session Pooler host \`aws-0-eu-central-1.pooler.supabase.com:5432\`, user \`postgres.mteguzgbiuexmdcrqajj\`, database \`postgres\`. |
| \`.github/workflows/notifications.yml\` | \`PRODUCTION_OPS_HORIZON_BASE_URL\`, \`PRODUCTION_OPS_NOTIFICATIONS_CRON_SECRET\` | GitHub Environment \`production-ops\`. |
| \`.github/workflows/affiliate-reconcile.yml\` | \`PRODUCTION_OPS_HORIZON_BASE_URL\`, \`PRODUCTION_OPS_NOTIFICATIONS_CRON_SECRET\` | GitHub Environment \`production-ops\`. Awin credentials are documented as Render-only. |
| \`.github/workflows/horizon-agent-runs.yml\` | \`PRODUCTION_OPS_HORIZON_BASE_URL\`, \`PRODUCTION_OPS_AGENT_RUNS_WORKER_SECRET\` or \`PRODUCTION_OPS_NOTIFICATIONS_CRON_SECRET\` | GitHub Environment \`production-ops\`; worker accepts either secret. |
| \`.github/workflows/ci.yml\` | none | Optional CI does not need production secrets. |
| \`.github/workflows/horizon-steward.yml\` | inspect workflow before changing | Read-only engineering monitor; do not assume production write access. |

**Repository secret names previously visible in the owner's GitHub settings (2026-12-08):** \`VZG_DB_PASSWORD\`, \`BACKUP_GPG_PASSPHRASE\`, \`NOTIFICATIONS_CRON_SECRET\`, \`HORIZON_BASE_URL\`, \`PRODUCTION_DB_READ_URL\`. Values are not readable to agents through the GitHub connector.

Important current-main distinction:
- \`VZG_DB_PASSWORD\` is used by the current migration workflow.
- The current migration workflow does **not** reference \`PRODUCTION_DB_READ_URL\` or \`BACKUP_GPG_PASSPHRASE\`.
- Current scheduled workflows look for the prefixed \`PRODUCTION_OPS_*\` names in the \`production-ops\` Environment; the older repository-level names do not automatically satisfy those lookups.
- Do not ask the owner to recreate a secret until the active workflow and actual GitHub Environment state have been inspected.

### 5.3 Where a human/agent retrieves configuration

- Local development: \`.env.local\` copied from \`.env.example\`; never commit it.
- Render runtime: Render service → **Environment**. Use only the environment keys needed by the active code path.
- GitHub repository secrets: Repository → Settings → Secrets and variables → Actions → **Repository secrets**.
- GitHub environment secrets: Repository → Settings → Environments → \`production-ops\` (or the specific environment named by the workflow).
- Supabase: Project dashboard above → Project Settings / API for project-level connection details; SQL Editor for controlled database operations.

## 6. CURRENT DASHBOARD LANDSCAPE — DO NOT DUPLICATE

| Surface | Route | Current state |
|---|---|---|
| Platform Admin Dashboard | \`/{locale}/admin\` | No verified overview/index page on current \`main\`; build this using the roadmap. |
| Admin users | \`/{locale}/admin/users\` | Exists; guarded by \`getAdmin()\`. |
| Admin user journey | \`/{locale}/admin/users/[id]\` | Exists; guarded by \`getAdmin()\`. |
| Admin forum | \`/{locale}/admin/forum\` | Exists; guarded by \`getAdmin()\`. |
| Admin page editor | \`/{locale}/admin/editor\` | Exists; uses \`getEditorEmail()\`. |
| Employer / HR dashboard | \`/{locale}/welcome-desk/standort\` | Exists; \`StandortPanel\` + manager subcomponents. |
| Customer dashboard | \`/{locale}/dashboard\` | Separate end-user surface. |
| Customer control tower | \`/{locale}/control-tower\` | Owner-scoped customer feature, not platform Admin. |

## 7. AGENT OPERATING CONTRACT — FAST DELIVERY

- Implement product value first. Do not turn optional audits, optional hardening, full-suite CI, architecture documents, or extra environments into blockers for unrelated work.
- Use the exact paths in \`docs/GROKBOT_FIRST_FIX_PATHS_BG.md\` before broad searching.
- Reuse existing code, tables, API routes, secrets, and integrations. Do not create duplicate auth, tenant, case, document, AI-routing, or dashboard systems.
- For the Admin Dashboard, start with read-only overview and existing data sources. Do not add a new database schema for KPI cards.
- Preserve the existing user login, organization ownership, RLS/tenant separation, server-only credentials, and consent boundaries. These are working product data boundaries, not process gates.
- Do not reveal real values of secrets. Show only a variable's name and whether the runtime reports it as configured.
- Do not modify Production data or apply SQL migrations unless the owner explicitly requests that exact operation.
- Keep the owner-facing report short: changed files, behavior delivered, checks actually run, and the next concrete action (only if needed).

## 8. GROKBOT TOKEN-SAVING RULES

1. Read the four start-here files once per task; do not re-open them unless they changed.
2. Begin from the exact route/file listed for the issue. Use targeted search on a single symbol or path only if that file does not reveal the implementation.
3. Do not run broad repository scans, duplicate audits, full dependency inventories, or full test suites for a one-file task.
4. Do not revisit findings marked **CODE FIXED** unless a regression is reproduced.
5. For each task, report: (a) finding ID, (b) exact files changed, (c) smallest relevant test, (d) whether Production was touched.
6. If a finding needs a live Production check, use a read-only query or runtime check first; do not invent a successful result.

---

**Single source of current task order:** \`docs/GROKBOT_FIRST_FIX_PATHS_BG.md\`  
**Single source of dashboard build scope:** \`docs/GROKBOT_DASHBOARD_ROADMAP_BG.md\`
