# HORIZON repo map — read this first, reuse what exists

> Short map for coding agents (Copilot, OpenCode, Cline, Claude, Hermes, ChatGPT). Verified against `main` on 2026-12-15.
> Rules and lessons live in `AGENTS.md`, `CLAUDE.md` and `docs/agent-playbook/`; the product source of truth is `docs/HORIZON_CONSTITUTION.md`.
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

## Top-level directories
| Path | Purpose |
|---|---|
| `app/` | Next.js App Router. `app/[locale]/` = pages (de/bg), `app/api/` = route handlers |
| `components/` | React UI by domain: `chat`, `scanner`, `letters`, `welcome-desk`, `finance`, `guide`, `ui` (design system "desk"), `brand` |
| `lib/` | all server and shared logic, by domain (below) |
| `messages/` | UI texts `de.json`, `bg.json` (surgical edits, UTF-8 without BOM) |
| `i18n/` | next-intl routing and request config |
| `supabase/` | `migrations/`, `rollback/`, config. Restricted: write files only, never apply |
| `docs/` | constitution, blueprints, `agent-playbook/`, `ops/` (Fly deploy), audits, ideas |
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
- Apply: `.github/workflows/horizon-apply-migration.yml` (manual dispatch, input = file name; validates on a disposable PostgreSQL first). History repair: `docs/SUPABASE_MIGRATION_HISTORY_REPAIR.md`.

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
1. Read this file, `AGENTS.md`, the playbook file for your task type, and the Constitution for product changes.
2. `rg` the repo for the feature; open the module in the table above; extend it instead of adding a parallel one.
3. Work in your own worktree/branch from fresh `origin/main`; open one PR; paste real check output.
4. If you think you need a new dependency, a migration or a new table: stop and say so in the PR instead.
