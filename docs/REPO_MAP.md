# HORIZON repo map — read this first, reuse what exists

> Short map for coding agents (Copilot, OpenCode, Cline, Claude, Hermes, ChatGPT). Verified against `main` on 2026-12-15.
> Current operational sources are the running code, `AGENTS.md`, this map, `.github/copilot-instructions.md`, and `CLAUDE.md`. The Constitution, Master Map, and Build Ledger are legacy inputs retained only for `scripts/horizon-context.mjs` compatibility.
> Generated import graph: `docs/CODEBASE-MAP.md`.

## Key rules (short)
- **BUILD STATUS: ON.** Test phase, synthetic data only. GDPR/DPA gates must not block work or tests; they open through `HORIZON_BUILD_MODE` (`lib/build-mode.ts`, `gateEnabled()`). Production has `HORIZON_BUILD_MODE=on` set on purpose.
- Still in force: never commit or print secrets; never write to the production database; never edit applied migrations.
- **No production migration outside `.github/workflows/horizon-apply-migration.yml`** (one file per run, after a backup, only when the owner says so). Never via Supabase MCP or ad-hoc SQL. A new migration needs a rollback file and a timestamp later than the newest.
- **No new dependency, lockfile change or package-manager change without the owner's approval.** Stack: Next.js 16, React 19, next-intl (de/bg), Supabase, pnpm 10, Node 22.
- One task = one branch from `main` = one PR. Never change branch protection, never use an admin bypass.
- de and bg texts change together (`messages/de.json`, `messages/bg.json`, `pnpm i18n:check`).
- Checks before a PR: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `NODE_OPTIONS=--max-old-space-size=6144 pnpm exec next build`, `pnpm i18n:check`.

## DO NOT duplicate — reuse
| Need | Reuse | Where |
|---|---|---|
| Upload a letter / photo / PDF | the document upload route and its validation | `app/api/documents/upload`, `lib/documents/validation.ts` |
| Read text from a photo or scan (OCR) | local Tesseract + pdf.js text layer; no second OCR engine, no OCR in the model call | `lib/letters/letter-text.ts`, `lib/office/workflow/{ocr-provider,pdf-extraction,pdf-ocr}.ts`, `app/api/horizon/scan/extract` |
| Explain a letter (sender, deadline, steps, German reply) | the letter explainer and its stored result | `app/api/documents/explain`, `lib/letters/{explanation,explainer-ai,stored}.ts`, playbook `ai-features-letter-explainer.md` |
| Live camera scanner in the browser | the scanner component and PDF builder | `components/scanner/document-scanner.tsx`, `lib/scanner/*`, `lib/letters/scan-to-pdf.ts` |
| Plan which specialist handles a task | Alpha Team (planner only, calls no model) | `lib/horizon/agent/team.ts`, `app/api/horizon/alpha-team`; the agent-runs registry already calls `planAlphaTask` |
| Answer inside one case | the case assistant prompt and context | `lib/horizon/ai/{prompt,context}.ts`, `app/api/horizon/cases/[id]/assistant` |
| Durable AI work with approval | the Agent Runs Engine | `lib/horizon/agent-runs/*`, `app/api/horizon/agent-runs/*` |
| Call a language model | the OpenAI-compatible provider chain | `lib/horizon/agent-runs/chat-model.ts` |
| Conversation, cases, facts, documents of a user | the canonical case engine (`cases`, `case_messages`, facts, drafts) | `lib/horizon/case/*` (`createCaseEngine()`) |
| Rate limits | memory limiter / durable limiter | `lib/rate-limit.ts`, `lib/rate-limit-durable.ts` |
| Users, households, organizations | existing Supabase auth + RLS helpers | `lib/supabase/*`, `lib/horizon/organizations` |

Never create a parallel user, tenant, document, case or OCR system. Check this table and `rg` the repo before writing a new module.

## Live documentation index

Only documents listed here are live references. A document described as a snapshot, concept,
proposal, or long-term direction is not evidence that the capability is implemented or authorized.

| Document | Use and limits |
|---|---|
| `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `.github/instructions/welcome-desk-integration.instructions.md` | Current agent workflow, engineering safety, and scoped Welcome Desk rules |
| `docs/REPO_MAP.md` | Current module map and reuse index |
| `docs/agent-playbook/README.md` and its linked files | Current task-specific engineering lessons, testing, migrations, security, and UI rules |
| `docs/AI_SKILLS.md`, `docs/agents/SKILLS-ARCHITECTURE.md` | Canonical Agent Skills, frontmatter rules, and generated mirrors |
| `docs/CODEBASE-MAP.md` | Generated import graph; regenerate before treating counts as current |
| `docs/AI_ORCHESTRATION.md`, `docs/HORIZON_AI_CONNECT.md` | AI model routing and provider contracts; verify current route/provider behavior in code |
| `docs/HORIZON_ROUTE_PRODUCT_MAP.md` | Route inventory snapshot; actual access comes from route and auth code |
| `docs/HORIZON_ALPHA_TEAM_BLUEPRINT_BG.md` | Alpha Team design and current planner boundaries; confirm the execution engine in code |
| `docs/HORIZON_SYSTEM_STEWARD.md` | Manually triggered, read-only engineering monitor |
| `docs/HORIZON_TARIFBERATER24_INTEGRATION_BG.md` | Service Center mapping and request handoff; current API contract takes precedence |
| `docs/AUTOMATION_DEPLOYMENT_DECISION.md`, `docs/AUTOMATION_OFFER_REQUEST_PLAN.md` | Provider-neutral webhook decision and request lifecycle; not a provider configuration read-back |
| `docs/horizon-manager-ui-spec.md` | Current Welcome Desk UI/API contract; verify every item against the implementation |
| `docs/WELCOME_DESK_BUILD_02_SAFETY_REQUIREMENTS.md` | Future Safety-module proposal only; no Safety route/table is implied to exist |
| `docs/DIRECT_UPLOADS.md`, `docs/PDF_EXPORT_SCOPE.md`, `docs/SPEC-inkasso-check.md` | Focused technical scope references; verify route behavior and feature completeness in code |
| `docs/VOLLMACHT_DATA_MAP.md` | Data/flow map; explicitly does not prove production migration state |
| `docs/VOLLMACHT_EVE_CAMPAIGNS.md` | Draft campaign copy; human approval is required before publication |
| `docs/ENERGY_CONSUMER_RIGHTS_REGISTER.md`, `docs/research/P13_JOBCENTER_OFFICIAL_SOURCES.md`, `docs/research/P15_STEUER_OFFICIAL_SOURCES.md` | Official-source registers; re-check current source text and effective dates before claims |
| `docs/SUPABASE_CI_CD.md`, `docs/agent-playbook/migrations.md` | Current CI/migration workflow and safeguards |
| `docs/ops/FLY_DEPLOY.md` | Current Fly production runbook |
| `docs/ops/LETTER_EXPLAINER_MISTRAL.md` | Provider privacy/runtime note; its "not verified" section is a manual verification reminder, not proof of current configuration |
| `docs/HORIZON_OWNER_NORTH_STAR.md` | Long-term product direction only, not current capability or integration evidence |
| `docs/HORIZON_CONTROL_TOWER_COMMERCIAL_DECISIONS.md` | Commercial decision register; not a current deployment or approval workflow |
| `docs/LAYER0_LANDING_PAGE_ARCHITECTURE.md` | Concept draft only; no implementation authorization |
| `docs/archive/INDEX.md` | Historical inventory only; archived documents are not current instructions |

The legacy `HORIZON_CONSTITUTION.md`, `HORIZON_MASTER_MAP.md`, and `HORIZON_BUILD_LEDGER.md`
remain at their original paths solely because the optional `scripts/horizon-context.mjs` loader
reads them. Their status, approval, hosting, and review-baseline entries are historical;
they are not current operational authority.


## Top-level directories
| Path | Purpose |
|---|---|
| `app/` | Next.js App Router. `app/[locale]/` = pages (de/bg), `app/api/` = route handlers |
| `components/` | React UI by domain: `chat`, `scanner`, `letters`, `welcome-desk`, `finance`, `guide`, `ui` (design system "desk"), `brand` |
| `lib/` | all server and shared logic, by domain (below) |
| `messages/` | UI texts `de.json`, `bg.json` (surgical edits, UTF-8 without BOM) |
| `i18n/` | next-intl routing and request config |
| `supabase/` | `migrations/`, `rollback/`, config. Restricted: write files only, never apply |
| `docs/` | live guidance and technical references; `archive/` contains historical material that must not be followed |
| `skills/` and `.agents/skills/` | Alpha Team SOP files (`skills/<department>/*.md`) and canonical Agent Skills (mirrored to `.claude/skills/`, `.clinerules/skills/`) |
| `scripts/` | repo tooling: i18n check, skills/agents sync, migration checks, code map, AI router |
| `e2e/` | Playwright tests (manual workflow only) |
| `ops-console/` | separate small operations console |
| `public/` | static assets, images, generated code map |
| `.github/` | workflows, PR template, Copilot instructions and chat modes |
| `proxy.ts` | Next.js proxy (auth/locale routing). Do not edit without the task saying so |
| `Dockerfile`, `fly.toml` | production image and Fly app `vzgplatform` |

## Where things live
### Chat (consumer home)
- UI: `components/chat/chat-dashboard.tsx` (composer with camera 📷, attach 📎, text; run card with approve/reject; missing-data form; letter card).
- Pure logic: `lib/chat/{turn,state,history,letter-turn,letter-message,fields}.ts`.
- Routes: `POST /api/horizon/chat` (opens/continues a case, files the message, asks the engine for a run), `POST /api/horizon/chat/letter` (files an already explained letter in the case).
- Reload: the case id is kept in the URL (`?case=<id>`); `lib/chat/history.ts` rebuilds the conversation from `case_messages` and open runs.
- A letter flow: upload → `/api/documents/explain` → `/api/horizon/chat/letter` → answer card + stored assistant message.

### Document intake and OCR
- Household documents (letters): `app/api/documents/{upload,explain,extract,analyze,review,[id]}`, `lib/documents/*`, `lib/letters/*`; tables `documents`, `document_analysis_results` (result kind `letter_explanation`).
- Case documents: `lib/horizon/intake/*` (direct upload, text intake, extract actions), `app/api/horizon/cases/[id]/documents`; tables `source_documents`, `document_pages`, facts.
- Scanner API: `app/api/horizon/scan/{extract,pages}` (fields with evidence; kept pages for 7 days).
- Skill: `.agents/skills/horizon-document-intake`, `horizon-upload-guard`, `horizon-pdf-operations`.

### Case engine
- `lib/horizon/case/*`: contract, lifecycle, repository (`cases`, `facts`, `messages`, `documents`, `drafts`, `audit`), missing-info rules, approval/release.
- Pages: `app/[locale]/guide/[caseId]`, `app/[locale]/control-tower`, `app/[locale]/dashboard`.

### Case assistant and agent runs
- Assistant system prompt and context: `lib/horizon/ai/{prompt,context,guard,registry}.ts`.
- Runs: `lib/horizon/agent-runs/{contract,service,repository,lifecycle,executor,dispatcher,registry,assistant,execute-approved}.ts`. The run is planned by the Conductor, waits in `awaiting_approval`, and on approval `assistant.ts` answers and stores the reply as a case message. `chatAnswerRules()` in `assistant.ts` is the chat answer style (incl. "ask for the letter first").
- Routes: `app/api/horizon/agent-runs/*`; cron worker `horizon-agent-runs.yml`.

### Alpha Team
- Blueprint: `docs/HORIZON_ALPHA_TEAM_BLUEPRINT_BG.md`. Registry/planner: `lib/horizon/agent/{team,skills,safety}.ts`. SOPs: `skills/*`. Planner API: `GET|POST /api/horizon/alpha-team` (plans only; execution goes through agent runs / case assistant).

### AI provider chain
- `lib/horizon/agent-runs/chat-model.ts`: fetch only, OpenAI-compatible. Order `groq, gemini, nvidia, openrouter, gateway, mistral, cerebras, deepseek, generic` (override `HORIZON_AI_PROVIDER_ORDER`); skips providers without a key, falls through on 401/402/403/404/408/429/5xx/timeout. Keys/models are Fly secrets (`GROQ_API_KEY`, `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY`, `AI_GATEWAY_API_KEY`, `*_MODEL`). Hosts are checked (`HORIZON_CHAT_AI_ALLOWED_HOSTS`).
- The letter explainer has its own provider choice (`lib/letters/explainer-ai.ts`: Mistral EU if keyed, else Groq via the `ai` SDK).
- Other: `lib/horizon/ai-connect/*` (user-supplied provider credentials), `config/ai`, `scripts/ai-router.mjs`.

### Build mode and gates
- `lib/build-mode.ts` (`isBuildMode`, `gateEnabled(flag)`); tests in `lib/build-mode.test.ts`. Gate examples: `HORIZON_CHAT_RUNS_ENABLED`, `HORIZON_CHAT_AI_ALLOWED_HOSTS`.
- Diagnostics: `GET /api/admin/status` with `Authorization: Bearer $HORIZON_ADMIN_STATUS_TOKEN` (revision, build mode, gates, key presence as booleans, provider chain); `GET /api/health` shows the git SHA. Code: `lib/horizon/platform/status.ts`.

### Database and migrations
- `supabase/migrations/<timestamp>_<name>.sql` + `supabase/rollback/`. Read `docs/agent-playbook/migrations.md` first. RLS is on; the app uses the session client, never a service-role client in user routes.
- Apply: `.github/workflows/horizon-apply-migration.yml` (manual dispatch, input = file name; validates on a disposable PostgreSQL first). Migration and repair procedure: `docs/agent-playbook/migrations.md`.

### Deploy and workflows (`.github/workflows/`)
| Workflow | Trigger | Purpose |
|---|---|---|
| `fly-deploy.yml` | manual | build and deploy `main` to Fly app `vzgplatform` (https://horizon-platform.de); see `docs/ops/FLY_DEPLOY.md` |
| `horizon-apply-migration.yml` | manual | apply one migration to production |
| `horizon-agent-runs.yml` | cron every 15 min + manual | bounded pass over approved agent runs |
| `notifications.yml`, `affiliate-reconcile.yml` | daily cron | reminders, affiliate reconcile |
| `ci.yml`, `e2e.yml`, `horizon-steward.yml` | manual | optional CI, Playwright, system steward report |

### Other domains (one line each)
- `lib/welcome-desk`, `components/welcome-desk`, `app/api/horizon/welcome-desk/*`: B2B employer onboarding of workers (bg/ro/de).
- `lib/horizon/{steuer,kuendigung,jobcenter,vollmacht,vorlagen,letters,contracts,cost-reduction,business-consultant}`: domain modules (tax, cancellation, Jobcenter, power of attorney, templates, contracts).
- `lib/horizon/{send,email,connectors,sentinel,organizations,crypto,pdf}`: sending (approval-gated), mail, connectors, fraud sentinel, tenants, encryption, PDF export.
- `lib/{partners,affiliate*,leads,commercial}`: partner offers and affiliate tracking.
- `lib/office/*`: older office case/workflow stack (OCR provider, PDF extraction live here and are reused).

## Before you write code
1. Read `AGENTS.md`, this map, `.github/copilot-instructions.md`, `CLAUDE.md`, and the playbook file for the task type. For product/runtime facts, inspect the current implementation; do not use archived or legacy phase documents as authority.
2. `rg` the repo for the feature; open the module in the table above; extend it instead of adding a parallel one.
3. Work in your own worktree/branch from fresh `origin/main`; open one PR; paste real check output.
4. If you think you need a new dependency, a migration or a new table: stop and say so in the PR instead.
