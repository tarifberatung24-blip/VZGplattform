# HORIZON build plan: step prompts
Source of truth for agents executing the HR-features plan. Execute one step per branch and PR. Status is tracked by the owner/BuildingTeam.
Merged on main (checked 2026-12-12): 0a (PR #305), 0b (PR #304, migration applied), 1a (PR #307), 2a (PR #311, fix #313), 3a (PR #308), 4 (PR #309), 5a (PR #312), 7a (PR #310). Migrations 20261212110000 (2a) and 20261212140000 (5a) are merged; BuildingTeam must confirm they are applied before 2b and 5b start.
Open: 1b, 1c, 2b, 3b, 5b, 5c, 6a, 6b, 6c (optional), 7b. Do not redo a merged step.
Migration timestamps: a new migration must be later than the newest file in supabase/migrations on origin/main when you branch (at the time of writing 20261212140000). If main has moved, bump your timestamp and its rollback name, and tell me.

## Milestone: AI Agent Core · NEXT PRIORITY after Control Tower (added 2026-12-14)
Order: Control Tower (done, PRs #343–#349) → **AI Agent Core** → remaining HR steps below (1b, 1c, 2b, 3b, 5b, 5c, 6a–6c, 7b) as capacity allows.
Status: planned only. No code until the owner starts phase AC-1.

**Goal.** One reusable AI agent core that powers sector modules (energy tariffs first, then real estate) and can later be offered to other sites/operating systems via API, without copying all of HORIZON.

**Business model.** Firms in different industries pay a monthly subscription per sector to use the HORIZON agent infrastructure (core + their sector module + their dashboard).

**Constraints (all phases).**
- Infrastructure limit: max €15/month in total. No new paid services until existing components (Render, Supabase, current LLM setup) are proven insufficient; any exception needs the owner's explicit yes.
- Build on the existing stack: Next.js 16, Supabase auth/RLS, free Vercel AI SDK (library only, no new paid service), existing LLM provider setup.
- GDPR: no customer/worker personal data to external LLMs. Until a signed DPA + Zero Data Retention exist, the agent may only use general knowledge and anonymized fields (e.g. tariff type, consumption, price), never names, contracts or documents.
- Normal repo rules apply: one phase step = one branch = one PR; new migrations only as files with rollback, applied by the owner's workflow.

**Phases (sequential, each starts after the previous one is merged and verified).**
1. **AC-1 · Agent core skeleton.** Client chat UI (opens as a Control Tower glass panel), conversation memory per user (Supabase, RLS), agent profiles (persona, prompt, allowed tools per sector), external function hooks (typed tool registry the sector modules plug into), and handoff to human support (escalation creates a case/notification for staff). No sector logic yet.
2. **AC-2 · Energy tariff module ("Tarifberater").** First sector plugged into the core: tools that read the user's own contracts/deadlines from Control Tower modules, answer tariff questions, and suggest optimizations with a clear "no legal/financial advice" boundary. Real tariff comparison data is a separate decision (source and cost to be approved).
3. **AC-3 · Real estate core variant.** Same core, new profile and tools: listings, viewings, leads, plus a broker-facing dashboard where brokers review conversations, take over (handoff) and serve clients. Target reuse on imoteasy.
4. **AC-4 · Reusable template / API.** Package the core so other sites or operating systems integrate it via API (and/or an embeddable widget) with per-tenant config, sector profile and tools, without importing HORIZON code. Basis for the per-sector subscription.

**Done when:** each phase has passing typecheck, tests and build, is merged, is live on Render, and has been checked by a real logged-in user.

## 0A: Стъпка 0а · Синхронизиране на package-lock.json · ГОТОВО (PR #305)
- Branch: `chore/sync-package-lock`
- Migration: няма
- Effort: S
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c chore/sync-package-lock origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: no new user-visible text in this step.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: chore: re-sync package-lock.json with package.json
FACTS (verified on origin/main): package.json declares framer-motion ^15.0.1. package-lock.json (about 11,900 lines) contains no framer-motion, motion-dom or motion-utils; pnpm-lock.yaml contains all three. CI (.github/workflows/ci.yml) installs with pnpm install --frozen-lockfile and package.json says packageManager pnpm@10.34.9. docs/agent-playbook/hard-rules.md says both lockfiles are tracked on purpose (open item L6 in docs/GROKBOT_FIRST_FIX_PATHS_BG.md, the owner decides). There is no render.yaml, so the Render build command cannot be verified from the repo.
DECISION TO APPLY: do NOT delete package-lock.json (Render may still run npm, and removing it is the owner's L6 decision). Regenerate it:
1. npm install --package-lock-only --ignore-scripts
2. Verify: grep -c framer-motion package-lock.json is above 0 and motion-dom and motion-utils are present; npm ci --dry-run succeeds; git diff --exit-code pnpm-lock.yaml package.json (both unchanged).
3. git diff --stat origin/main must show only package-lock.json and the doc line below. If npm bumps unrelated direct dependencies: git checkout origin/main -- package-lock.json and retry once; if still noisy, stop and report.
4. In docs/agent-playbook/hard-rules.md, section "Dependencies and lockfiles", add one line: package-lock.json was re-synced on 2026-12-12 (framer-motion, motion-dom, motion-utils); keep it in sync whenever package.json changes, or the owner removes it (L6).

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch chore/sync-package-lock, open a pull request against main titled "chore: re-sync package-lock.json with package.json" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 0B: Стъпка 0б · Укрепване на сигурността на Welcome Desk (порт на PR #277) · ГОТОВО (PR #304)
- Branch: `fix/welcome-desk-hardening-v2`
- Migration: 20261212090000_welcome_desk_hardening_v2.sql + rollback
- Effort: M
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c fix/welcome-desk-hardening-v2 origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: ONLY a NEW file supabase/migrations/20261212090000_welcome_desk_hardening_v2.sql (additive and idempotent: create table if not exists, drop policy if exists + create policy) PLUS a matching rollback supabase/rollback/20261212090000_welcome_desk_hardening_v2.rollback.sql (first line: -- Rollback for 20261212090000_welcome_desk_hardening_v2.sql. ; it drops only what the migration added). NEVER edit an existing migration. Every new table: enable row level security with explicit policies using private.has_org_role(organization_id, array['owner','admin',...]) as in 20261211000000_organization_member_management.sql; SECURITY DEFINER functions use set search_path = '' and revoke from public, anon. Add an RLS test supabase/tests/rls/<name>.sql (pattern of welcome_desk_checklist_due_assignee.sql: begin; fixtures; do $$ asserts $$; rollback) and ONE psql line for it in the step 'Run Welcome Desk RLS integration contracts' of .github/workflows/ci.yml (the only workflow edit allowed). NEVER apply a migration to any database: production migrations run only through horizon-apply-migration.yml after a backup, started by BuildingTeam. Code must survive a migration that is not applied yet: map PGRST202 / 42883 / 42P01 / PGRST205 to a clear 503 (see isMissingFunctionError in lib/welcome-desk/members.ts).
3. i18n: no new user-visible text in this step.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: fix: Welcome Desk hardening v2 (Art. 9 consent RPC guard, reserved fact keys)
Port the SAFE parts of closed PR #277 (branch origin/fix/welcome-desk-audit-c1-h2-h3-m1) onto current main. Do NOT merge or rebase that branch: it is based on an older main and edited an already-applied migration. Read it with git fetch origin fix/welcome-desk-audit-c1-h2-h3-m1 and git show origin/fix/welcome-desk-audit-c1-h2-h3-m1:<path>. Take only the parts named below.
A. New migration supabase/migrations/20261212090000_welcome_desk_hardening_v2.sql with rollback supabase/rollback/20261212090000_welcome_desk_hardening_v2.rollback.sql:
 - create or replace private.welcome_desk_art9_consent_fact_guard() with the worker-origin-marker version from the branch's edited 20261209090000_welcome_desk_consent_and_trail_integrity.sql. It refuses insert/update/delete of key welcome_desk_art9_consent unless the transaction-local setting welcome_desk.art9_worker_origin is 'worker_invite'; the database owner/superuser and cascades at trigger depth above 1 stay allowed. The trigger welcome_desk_art9_consent_fact_guard already exists on public.extracted_facts: do not recreate it.
 - public.welcome_desk_record_worker_art9_consent(p_owner_id uuid, p_case_id uuid, p_value text, p_evidence text) returns uuid: SECURITY DEFINER, set search_path = '', checks that the case belongs to the owner, sets the marker with set_config(..., true), inserts the fact, clears the marker; revoke all from public, anon, authenticated; grant execute to service_role ONLY.
 - rollback: restore the previous guard body (current_user in ('anon','authenticated'), copied from supabase/migrations/20261209090000_welcome_desk_consent_and_trail_integrity.sql) and drop the RPC.
B. lib/welcome-desk/invite-upload.ts: replace ONLY the direct extracted_facts insert of the Art. 9 consent by admin.rpc("welcome_desk_record_worker_art9_consent", { p_owner_id, p_case_id, p_value, p_evidence }). Keep the old direct insert only as a fallback when the RPC is missing (error code PGRST202 or 42883), so deploy order does not matter. KEEP everything main already has and the branch lacks: MAX_DOCUMENTS_PER_INVITED_CASE = 60 with UPLOAD_LIMIT_REACHED, one consent fact per case (invite.art9OnFile), withModuleColumn and isWelcomeDeskScope, and the audit_events metadata (actor_type, invite_token_hash, sha256). Do NOT copy the branch version of this file: it would delete those. Extend lib/welcome-desk/invite-upload.test.ts: RPC success; RPC missing falls back; other RPC error gives UPLOAD_FAILED; a repeat upload writes no second consent.
C. lib/office/workflow/records.ts: confirmFacts rejects reserved keys welcome_desk_art9_consent and welcome_desk_payroll_handoff (trimmed, case-insensitive) with an error before any insert. Edit the long one-line function surgically. Port the branch test lib/office/workflow/confirm-facts-reserved-keys.test.ts.
D. supabase/tests/rls/welcome_desk_consent_and_trail_integrity.sql: port the branch's changed block (a direct service-role insert of the consent is now refused; the RPC records it; the marker does not leak past the call). CI replays all migrations before this test, so the old assertion would fail otherwise. The file is already listed in ci.yml: add no new line.
DO NOT PORT (important): the welcome_desk_create_first_organization RPC, the rewritten app/api/horizon/welcome-desk/organization/route.ts and the test welcome_desk_first_organization_race.sql. On main, self-service organization creation is deliberately closed: that route answers 403 ORGANIZATION_SELF_SERVICE_DISABLED and 20261210230000_restrict_create_organization.sql revoked public.create_organization from authenticated. Porting would reopen a tenant privilege-escalation hole, and the race it fixed no longer exists.
OVERLAP CHECK (put the result in your report): confirm that 20261210230000_restrict_create_organization.sql (only revoke/grant on create_organization) and 20261211000000_organization_member_management.sql (add_organization_member_by_email, list_organization_members) do not touch extracted_facts, the Art. 9 guard or the new RPC. Paste the grep -n output you used.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (OpenCode on Windows, Git Bash only):
- NEVER use PowerShell Set-Content, Out-File or > redirection to write files: they corrupt Cyrillic and add a BOM. Write every file as UTF-8 WITHOUT BOM with your edit tool.
- After editing run: file messages/bg.json messages/de.json. It must say UTF-8 and must not say 'with BOM'.
- git diff --stat origin/main must match the real size of the change. A bg.json with about 1500 changed lines means mojibake: restore it (git checkout origin/main -- messages/bg.json) and redo the edit surgically.
- Commit, then git push -u origin fix/welcome-desk-hardening-v2. Do NOT open a pull request.
- Print the branch name, the commit SHA and the validation output.
```

## 1A: Стъпка 1а · Шаблони за съобщения към работниците (вградени) · ГОТОВО (PR #307)
- Branch: `feat/wd-message-templates-builtin`
- Migration: няма
- Effort: S
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-message-templates-builtin origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): built-in multilingual message templates with send now
CONTEXT (verified in code): staff and worker messages live in table welcome_desk_site_messages (original_text, original_lang bg|ro|de, translated_text_de, translated_text_worker, sender_role manager|worker, status_tag, texts up to 2000 characters; migration 20261204121500). They are written by POST in app/api/horizon/welcome-desk/messages/route.ts, which uses authorizeWelcomeDeskCase and loadWelcomeDeskMemberships (lib/welcome-desk/server-access.ts), workerLanguageOf (lib/welcome-desk/pilot.ts) and translateSiteMessage (lib/welcome-desk/translation.ts). Worker languages are WORKER_LANGUAGES = bg, ro, de (lib/welcome-desk/checklist.ts). The staff composer is the onSendReply form in components/welcome-desk/manager/live.tsx; the LiveWorker type (components/welcome-desk/manager/types.ts) has name and site. Copy lives in siteCopy and workerCopy in lib/welcome-desk/pilot-copy.ts.
BUILD:
1. lib/welcome-desk/message-templates.ts (pure, no server-only import) + message-templates.test.ts. TEMPLATE_VARIABLES = name, site, date, time, contact_person. BUILTIN_TEMPLATES with keys welcome_first_day, bring_documents, address_registration_reminder; each has a title and a body in bg, ro and de (real, polite, administrative, at most 600 characters, no legal or tax advice, uses {name} style variables). Functions: templateVariables(body); renderTemplate(body, values) returning { ok: true, text } or { ok: false, missing: string[] }. Unknown variables and unresolved braces are errors; values are trimmed, limited to 100 characters and stripped of { and }.
2. app/api/horizon/welcome-desk/messages/route.ts POST: accept { caseId, templateKey, variables } as an alternative to free text. Render the German body and the worker-language body locally and insert into welcome_desk_site_messages with original_lang 'de', translated_text_de = German render, translated_text_worker = worker-language render. Do NOT call translateSiteMessage for templates (they are pre-translated: no LLM, no data leaves the server). Keep the existing 401/403/429 behaviour. Add tests.
3. components/welcome-desk/manager/live.tsx composer: a template select above the textarea (built-ins), inputs for the variables (name and site prefilled from the selected worker), a preview in the worker's language, and the existing send button. All strings in siteCopy bg and de.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-message-templates-builtin, open a pull request against main titled "feat(welcome-desk): built-in multilingual message templates with send now" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 1B: Стъпка 1б · Собствени шаблони на фирмата
- Branch: `feat/wd-message-templates-org`
- Migration: 20261212150000_welcome_desk_message_templates.sql + rollback
- Effort: M
- Prerequisite: 1а е мърджната

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-message-templates-org origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: ONLY a NEW file supabase/migrations/20261212150000_welcome_desk_message_templates.sql (additive and idempotent: create table if not exists, drop policy if exists + create policy) PLUS a matching rollback supabase/rollback/20261212150000_welcome_desk_message_templates.rollback.sql (first line: -- Rollback for 20261212150000_welcome_desk_message_templates.sql. ; it drops only what the migration added). NEVER edit an existing migration. Every new table: enable row level security with explicit policies using private.has_org_role(organization_id, array['owner','admin',...]) as in 20261211000000_organization_member_management.sql; SECURITY DEFINER functions use set search_path = '' and revoke from public, anon. Add an RLS test supabase/tests/rls/<name>.sql (pattern of welcome_desk_checklist_due_assignee.sql: begin; fixtures; do $$ asserts $$; rollback) and ONE psql line for it in the step 'Run Welcome Desk RLS integration contracts' of .github/workflows/ci.yml (the only workflow edit allowed). NEVER apply a migration to any database: production migrations run only through horizon-apply-migration.yml after a backup, started by BuildingTeam. Code must survive a migration that is not applied yet: map PGRST202 / 42883 / 42P01 / PGRST205 to a clear 503 (see isMissingFunctionError in lib/welcome-desk/members.ts).
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): organization message templates (CRUD, RLS)
PREREQUISITE: step 1a is merged (lib/welcome-desk/message-templates.ts exists). Branch from the fresh origin/main.
DB: table public.welcome_desk_message_templates (id uuid primary key default gen_random_uuid(); organization_id uuid not null references public.organizations(id) on delete cascade; template_key text not null check (template_key ~ '^[a-z0-9_]{1,60}$'); title text not null check (char_length(title) between 1 and 120); body_bg, body_ro, body_de text not null check (char_length between 1 and 1500); created_by uuid references auth.users(id) on delete set null; created_at and updated_at timestamptz not null default now(); unique (organization_id, template_key)). RLS: select for private.has_org_role(organization_id, array['owner','admin','member']); insert, update, delete only for array['owner','admin']; revoke all from anon; grant select, insert, update, delete to authenticated. RLS test (supabase/tests/rls/welcome_desk_message_templates.sql): another organization sees nothing, a member cannot write, an admin can, a worker cannot read.
CODE: app/api/horizon/welcome-desk/message-templates/route.ts with GET, POST, PATCH, DELETE, using loadWelcomeDeskMemberships (lib/welcome-desk/server-access.ts) and isWelcomeDeskStaffRole (lib/welcome-desk/access.ts) with the user's OWN supabase client (RLS does the isolation, no service role). Validate bodies with templateVariables() from 1a: only allowed variables. Missing table gives 503 MESSAGE_TEMPLATES_NOT_CONFIGURED. messages/route.ts POST also accepts templateId (loads the row, renders like a built-in). In live.tsx the picker lists built-in and organization templates; add a small manage dialog following components/welcome-desk/manager/dialogs.tsx (visible to owner and admin only).

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-message-templates-org, open a pull request against main titled "feat(welcome-desk): organization message templates (CRUD, RLS)" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 1C: Стъпка 1в · Изпращане по график
- Branch: `feat/wd-scheduled-messages`
- Migration: 20261212151000_welcome_desk_scheduled_messages.sql + rollback
- Effort: M
- Prerequisite: 1б е мърджната

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-scheduled-messages origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: ONLY a NEW file supabase/migrations/20261212151000_welcome_desk_scheduled_messages.sql (additive and idempotent: create table if not exists, drop policy if exists + create policy) PLUS a matching rollback supabase/rollback/20261212151000_welcome_desk_scheduled_messages.rollback.sql (first line: -- Rollback for 20261212151000_welcome_desk_scheduled_messages.sql. ; it drops only what the migration added). NEVER edit an existing migration. Every new table: enable row level security with explicit policies using private.has_org_role(organization_id, array['owner','admin',...]) as in 20261211000000_organization_member_management.sql; SECURITY DEFINER functions use set search_path = '' and revoke from public, anon. Add an RLS test supabase/tests/rls/<name>.sql (pattern of welcome_desk_checklist_due_assignee.sql: begin; fixtures; do $$ asserts $$; rollback) and ONE psql line for it in the step 'Run Welcome Desk RLS integration contracts' of .github/workflows/ci.yml (the only workflow edit allowed). NEVER apply a migration to any database: production migrations run only through horizon-apply-migration.yml after a backup, started by BuildingTeam. Code must survive a migration that is not applied yet: map PGRST202 / 42883 / 42P01 / PGRST205 to a clear 503 (see isMissingFunctionError in lib/welcome-desk/members.ts).
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): scheduled worker messages (daily run)
PREREQUISITE: steps 1a and 1b are merged. Branch from the fresh origin/main.
DB: table public.welcome_desk_scheduled_messages (id uuid pk default gen_random_uuid(); organization_id uuid not null references public.organizations(id) on delete cascade; owner_id uuid not null; case_id uuid not null; template_key text; template_id uuid references public.welcome_desk_message_templates(id) on delete set null; variables jsonb not null default '{}' check (pg_column_size(variables) < 2000); send_at timestamptz not null; status text not null default 'pending' check (status in ('pending','sent','cancelled','failed')); sent_message_id uuid; created_by uuid references auth.users(id) on delete set null; created_at timestamptz not null default now(); check (template_key is not null or template_id is not null); foreign key (case_id, owner_id) references public.cases(id, owner_id) on delete cascade, the same pattern as welcome_desk_site_messages). Index on (status, send_at) where status = 'pending'. RLS: select, insert and update for owner/admin/member of the organization via private.has_org_role; no delete (cancel = status 'cancelled'). RLS test included.
CODE: lib/welcome-desk/scheduled-messages.ts + test: deliverDueScheduledMessages(admin, now) selects pending rows with send_at <= now (limit 100), CLAIMS each row with update ... set status = 'sent' where id = X and status = 'pending' returning (two runs never send twice), renders it with message-templates.ts and inserts into welcome_desk_site_messages exactly like step 1a; a failure sets status 'failed'. Call it from app/api/notifications/run/route.ts, wrapped in try/catch and best effort like purgeScanPages in that file (missing table gives null and never fails the run); add its counts to the JSON totals. API: app/api/horizon/welcome-desk/messages/schedule/route.ts with POST (create) and DELETE (cancel, status 'cancelled'). UI in live.tsx: a date-time input "Send later". The cron (.github/workflows/notifications.yml) runs once a day at 06:00 UTC; do NOT edit workflows; say in the UI help text that scheduled messages go out with the next daily run.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-scheduled-messages, open a pull request against main titled "feat(welcome-desk): scheduled worker messages (daily run)" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 2A: Стъпка 2а · Стъпка „разрешително“ и логика за напомняния · ГОТОВО (PR #311, поправка #313)
- Branch: `feat/wd-checklist-reminder-logic`
- Migration: 20261212110000_welcome_desk_checklist_permit_and_reminder_kinds.sql + rollback
- Effort: M
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-checklist-reminder-logic origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: ONLY a NEW file supabase/migrations/20261212110000_welcome_desk_checklist_permit_and_reminder_kinds.sql (additive and idempotent: create table if not exists, drop policy if exists + create policy) PLUS a matching rollback supabase/rollback/20261212110000_welcome_desk_checklist_permit_and_reminder_kinds.rollback.sql (first line: -- Rollback for 20261212110000_welcome_desk_checklist_permit_and_reminder_kinds.sql. ; it drops only what the migration added). NEVER edit an existing migration. Every new table: enable row level security with explicit policies using private.has_org_role(organization_id, array['owner','admin',...]) as in 20261211000000_organization_member_management.sql; SECURITY DEFINER functions use set search_path = '' and revoke from public, anon. Add an RLS test supabase/tests/rls/<name>.sql (pattern of welcome_desk_checklist_due_assignee.sql: begin; fixtures; do $$ asserts $$; rollback) and ONE psql line for it in the step 'Run Welcome Desk RLS integration contracts' of .github/workflows/ci.yml (the only workflow edit allowed). NEVER apply a migration to any database: production migrations run only through horizon-apply-migration.yml after a backup, started by BuildingTeam. Code must survive a migration that is not applied yet: map PGRST202 / 42883 / 42P01 / PGRST205 to a clear 503 (see isMissingFunctionError in lib/welcome-desk/members.ts).
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): optional work-permit step and checklist reminder logic
CONTEXT (verified in code): lib/welcome-desk/checklist.ts defines CHECKLIST_STEP_KEYS = anmeldung, steuer_id, sv_nummer, krankenkasse, bankkonto, kindergeld and the statuses todo, in_progress, done, blocked, not_applicable. The table welcome_desk_checklist_items has a CHECK on step_key (migration 20261114140000_welcome_desk_checklist.sql, line 27) and, since 20261208100000, due_date and assignee_id. lib/welcome-desk/payroll.ts gates payroll on steuer_id, sv_nummer, krankenkasse, bankkonto and anmeldung and deliberately never stores the identifier values. lib/welcome-desk/notifications.ts has WelcomeDeskNotificationKind with 4 kinds, and welcome_desk_notifications.kind has a matching CHECK (migration 20261207152000, whose header says NOT APPLIED to production: do not assume the table exists). BG and RO workers are EU citizens and need no work permit, so the new step is optional and never gates payroll.
BUILD:
1. Migration: (a) replace the step_key CHECK on welcome_desk_checklist_items so it also allows 'arbeitserlaubnis'. Look the constraint up in pg_catalog by definition inside a do block, drop it, add a NAMED constraint, and guard everything with "if the table exists". (b) Do the same for welcome_desk_notifications.kind: add 'checklist_reminder' and 'deadline_reminder' (step 5 uses the second). Rollback: restore the old constraints; first delete rows that use the new values and say so in a comment. RLS test: the new step and kinds are accepted, an invalid one is rejected.
2. lib/welcome-desk/checklist.ts: add the key arbeitserlaubnis (optional, not gating payroll) with bg, ro and de labels, explanations and documents following the existing entries; update checklist.test.ts and prove in payroll.test.ts that it never gates payroll. Add the new label to stepShortLabel in lib/welcome-desk/pilot-copy.ts for bg and de.
3. lib/welcome-desk/notifications.ts: extend WelcomeDeskNotificationKind with checklist_reminder and deadline_reminder.
4. lib/welcome-desk/checklist-reminders.ts + test (pure, no I/O): computeChecklistReminders({ items: { caseId, stepKey, status, dueDate, assigneeId }[], now }) returns reminders with reason 'overdue' (due_date before today), 'due_soon' (within 3 days) or 'missing' (no due date, status todo, for items older than 7 days if createdAt is given). Skip done and not_applicable. Output is sorted and deterministic. Dates are date-only strings, no timezone shifts.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-checklist-reminder-logic, open a pull request against main titled "feat(welcome-desk): optional work-permit step and checklist reminder logic" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 2B: Стъпка 2б · Напомняния за липсващи данни: ежедневно задание и екран
- Branch: `feat/wd-checklist-reminders-job-ui`
- Migration: няма
- Effort: M
- Prerequisite: 2а е мърджната и миграцията е приложена (BuildingTeam проверява)

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-checklist-reminders-job-ui origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): daily checklist reminders and progress UI
PREREQUISITE: step 2a is merged. Branch from the fresh origin/main.
BUILD:
1. lib/welcome-desk/checklist-reminders-run.ts + test: runChecklistReminders(admin, now) loads welcome_desk_checklist_items with status todo, in_progress or blocked joined with their case (organization_id, owner_id, title), calls computeChecklistReminders from 2a and, per reminder, dispatchWelcomeDeskNotification (lib/welcome-desk/notifications.ts) with kind 'checklist_reminder'. dedupeKey = "checklist:" + caseId + ":" + stepKey + ":" + reason + ":" + ISO week (one per week). Recipients: the assignee_id when set, otherwise listOrgAdminRecipients(organizationId). Title and body from copy, in the recipient's profile locale when known (see notificationLocale in lib/notifications/service.ts), else bg. A missing table or kind is not an error (return null).
2. Hook it into app/api/notifications/run/route.ts best effort (try/catch, like purgeScanPages), ONLY when env WELCOME_DESK_REMINDERS_ENABLED === "1" (feature flag, default off). Do not edit workflows.
3. UI: in components/welcome-desk/manager/case-sheet.tsx and people.tsx show a "done / total" progress bar and chips for overdue and missing steps using DeskStatusBadge. The worker invite page stays unchanged. Strings in siteCopy bg and de.
Not in this step: reminders to the worker (a later follow-up can reuse the step-1 templates).

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (OpenCode on Windows, Git Bash only):
- NEVER use PowerShell Set-Content, Out-File or > redirection to write files: they corrupt Cyrillic and add a BOM. Write every file as UTF-8 WITHOUT BOM with your edit tool.
- After editing run: file messages/bg.json messages/de.json. It must say UTF-8 and must not say 'with BOM'.
- git diff --stat origin/main must match the real size of the change. A bg.json with about 1500 changed lines means mojibake: restore it (git checkout origin/main -- messages/bg.json) and redo the edit surgically.
- Commit, then git push -u origin feat/wd-checklist-reminders-job-ui. Do NOT open a pull request.
- Print the branch name, the commit SHA and the validation output.
```

## 3A: Стъпка 3а · Документи с доказателства (преглед) · ГОТОВО (PR #308)
- Branch: `feat/wd-document-evidence`
- Migration: няма
- Effort: M
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-document-evidence origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): document evidence view (uploader, Art. 9 consent time, status)
CONTEXT (verified in code): a worker upload goes through app/api/horizon/welcome-desk/invite/[token]/documents/route.ts to saveInvitedDocument in lib/welcome-desk/invite-upload.ts. It writes the storage object, a source_documents row (status UPLOADED, sha256, size_bytes, mime), the Art. 9 consent as an extracted_facts row with key WELCOME_DESK_ART9_FACT = welcome_desk_art9_consent and value "welcome-desk-art9-v1|<ISO time>" (ART9_CONSENT_VERSION in lib/welcome-desk/pilot.ts), and an audit_events row with action document_intake_added and metadata { document_id, step, via: 'welcome_desk_invite', actor_type: 'worker_invite', invite_token_hash, sha256 }. Staff list the documents with GET in app/api/horizon/welcome-desk/checklist/[caseId]/documents/route.ts. Hiring-stage documents (welcome_desk_candidate_documents) already have human_verified_by/at, retention_until and source_provenance, with the UI in components/welcome-desk/manager/candidate-documents-dialog.tsx. Worker documents have no evidence panel.
BUILD (read-only, no migration):
1. lib/welcome-desk/document-evidence.ts + test (pure): buildDocumentEvidence({ document, consentFact, auditEvents }) returns { documentId, step, uploadedBy: 'worker_invite' | 'staff' | 'unknown', uploadedAt, sha256Short (first 12 characters), sizeBytes, mime, consent: { required, givenAt, version }, status }. Parse "version|iso" defensively (bad input gives null, never throws). Never expose invite_token_hash.
2. Extend the GET documents route to return an evidence object per document: load the consent fact and the document_intake_added events of the case (use the user's own client; if RLS does not allow reading audit_events, use the admin client only AFTER authorizeWelcomeDeskCase, like the other routes in that folder). Organization scoping stays unchanged. Update the route tests.
3. UI: an evidence row per document in components/welcome-desk/manager/case-sheet.tsx (uploader, upload time, consent time, status via DeskStatusBadge). Strings in siteCopy bg and de.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-document-evidence, open a pull request against main titled "feat(welcome-desk): document evidence view (uploader, Art. 9 consent time, status)" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 3B: Стъпка 3б · Изтриване на документ (право на заличаване)
- Branch: `feat/wd-document-erasure`
- Migration: няма (ако audit_events не позволява новото действие: спри и кажи)
- Effort: M
- Prerequisite: 3а е мърджната

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-document-erasure origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): staff deletion of worker documents with audit trail
CONTEXT (verified in code): only hiring-stage documents can be deleted today: the DELETE in app/api/horizon/welcome-desk/candidates/[id]/documents/[documentId]/route.ts removes the row and writes the event 'document_deleted' to welcome_desk_candidate_agent_events, with the rate limit candidate-doc-delete (30 per 10 minutes). Worker documents (table source_documents, storage bucket source-documents, path in source_documents.path) have no delete route. audit_events is append-only (supabase/tests/rls/horizon_audit_events_append_only.sql).
BUILD:
1. DELETE app/api/horizon/welcome-desk/checklist/[caseId]/documents/[documentId]/route.ts: only owner and admin (authorizeWelcomeDeskCase + mayPerformWelcomeDeskAction). Order: verify the document belongs to the case; remove the storage object; delete the source_documents row; append audit_events with action 'document_deleted' and metadata { document_id, step, sha256, actor_id } (never file content, never invite_token_hash). Copy the order, rate limiting and error codes of the candidate DELETE route. If audit_events.action has a CHECK that excludes 'document_deleted', STOP and tell me: a migration would then be needed (20261212170000_*) and I must approve it first.
2. Tests: 401, 403 (member and worker), 404 (foreign case), 429, 200, storage failure leaves the row, row failure after storage removal is reported.
3. UI: a delete button with a confirm dialog (components/ui/dialog.tsx) in the evidence row from 3a; after success the list refreshes. Strings in siteCopy bg and de.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-document-erasure, open a pull request against main titled "feat(welcome-desk): staff deletion of worker documents with audit trail" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 4: Стъпка 4 · Център „какво да направя сега“ по роля · ГОТОВО (PR #309)
- Branch: `feat/wd-next-best-action`
- Migration: няма
- Effort: M
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-next-best-action origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(control-tower): role-based next best actions for Welcome Desk
CONTEXT (verified in code): app/[locale]/control-tower/page.tsx is a read-only server page (allowed in proxy.ts) that loads cases, deadlines, documents and agent runs defensively (null means "unavailable") and passes them to buildControlTower in lib/control-tower/view-model.ts (types TowerCase, TowerDeadline, SECTION_STATES ready/empty/unavailable). It renders components/control-tower/control-tower.tsx with copy from lib/control-tower/copy.ts. Welcome Desk signals already exist: welcome_desk_notifications (GET and PATCH app/api/horizon/welcome-desk/notifications/route.ts, UI components/welcome-desk/manager/notifications-inbox.tsx), welcome_desk_checklist_items (due_date, assignee_id, status), welcome_desk_candidate_agent_events waiting for a decision (route .../agent-events/[eventId]/decision), unverified candidate documents, and the user's organization role from loadWelcomeDeskMemberships (owner | admin | member | worker).
BUILD:
1. lib/welcome-desk/next-actions.ts + test (pure, no I/O, no AI): buildNextActions({ role, userId, items, notifications, pendingDecisions, unverifiedDocs, now }) returns at most 7 actions { id, priority 1-3, kind, caseId?, href, copyKey }. owner and admin: pending decisions, overdue steps, unverified documents, unassigned overdue steps. member: steps assigned to me that are overdue or due soon, unread notifications. worker: my own open steps and documents. Deterministic order: priority, then due date, then id. Test every role, empty input and the "unavailable" case.
2. control-tower/page.tsx loads the Welcome Desk data defensively with the user's own client (null becomes "unavailable", same pattern as the other sections). view-model.ts gets a new "nextActions" section with a SectionState. control-tower.tsx renders it with desk.tsx components. Show the top 3 also in components/welcome-desk/manager/overview.tsx.
3. Links only to existing paths, built with localizedPath from lib/i18n/routing, for example /welcome-desk/standort?view=people. Do not edit proxy.ts. Strings in lib/control-tower/copy.ts and siteCopy, bg and de.
Existing files you extend: view-model.ts, copy.ts, control-tower.tsx, page.tsx, overview.tsx. Adding code to them must not change the current sections (their tests must still pass).

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (OpenCode on Windows, Git Bash only):
- NEVER use PowerShell Set-Content, Out-File or > redirection to write files: they corrupt Cyrillic and add a BOM. Write every file as UTF-8 WITHOUT BOM with your edit tool.
- After editing run: file messages/bg.json messages/de.json. It must say UTF-8 and must not say 'with BOM'.
- git diff --stat origin/main must match the real size of the change. A bg.json with about 1500 changed lines means mojibake: restore it (git checkout origin/main -- messages/bg.json) and redo the edit surgically.
- Commit, then git push -u origin feat/wd-next-best-action. Do NOT open a pull request.
- Print the branch name, the commit SHA and the validation output.
```

## 5A: Стъпка 5а · Срокове: таблица и правила (без екран) · ГОТОВО (PR #312)
- Branch: `feat/wd-deadline-engine-core`
- Migration: 20261212140000_welcome_desk_worker_deadlines.sql + rollback
- Effort: M
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-deadline-engine-core origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: ONLY a NEW file supabase/migrations/20261212140000_welcome_desk_worker_deadlines.sql (additive and idempotent: create table if not exists, drop policy if exists + create policy) PLUS a matching rollback supabase/rollback/20261212140000_welcome_desk_worker_deadlines.rollback.sql (first line: -- Rollback for 20261212140000_welcome_desk_worker_deadlines.sql. ; it drops only what the migration added). NEVER edit an existing migration. Every new table: enable row level security with explicit policies using private.has_org_role(organization_id, array['owner','admin',...]) as in 20261211000000_organization_member_management.sql; SECURITY DEFINER functions use set search_path = '' and revoke from public, anon. Add an RLS test supabase/tests/rls/<name>.sql (pattern of welcome_desk_checklist_due_assignee.sql: begin; fixtures; do $$ asserts $$; rollback) and ONE psql line for it in the step 'Run Welcome Desk RLS integration contracts' of .github/workflows/ci.yml (the only workflow edit allowed). NEVER apply a migration to any database: production migrations run only through horizon-apply-migration.yml after a backup, started by BuildingTeam. Code must survive a migration that is not applied yet: map PGRST202 / 42883 / 42P01 / PGRST205 to a clear 503 (see isMissingFunctionError in lib/welcome-desk/members.ts).
3. i18n: no new user-visible text in this step.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): worker deadlines table and deadline rules
CONTEXT (verified in code): the existing table public.deadlines (user_id, title, due_at, status; migration 20260912134830_platform_schema_additive.sql) is per user and feeds the Control Tower. lib/notifications/rules.ts only reminds consumers about contract cancellation (deadline_30, deadline_7). lib/horizon/unterlagen/deadline.ts is about letters. Nothing exists for work permits, A1, Equal Pay or HÜD.
DB: table public.welcome_desk_worker_deadlines (id uuid pk default gen_random_uuid(); organization_id uuid not null references public.organizations(id) on delete cascade; owner_id uuid not null; case_id uuid not null; kind text not null check (kind in ('work_permit','a1','contract_end','equal_pay','hud')); due_date date not null; assignment_start date; status text not null default 'open' check (status in ('open','done','dismissed')); note text check (char_length(note) <= 500); created_by uuid references auth.users(id) on delete set null; created_at and updated_at timestamptz not null default now(); foreign key (case_id, owner_id) references public.cases(id, owner_id) on delete cascade; unique (case_id, kind)). Index (organization_id, status, due_date). RLS: select, insert, update for owner/admin/member via private.has_org_role, delete for owner/admin only. Never store permit numbers or other identifiers. RLS test included.
CODE (no API, no UI in this step): lib/welcome-desk/deadline-rules.ts + test (pure). DEADLINE_KINDS; deriveFromAssignmentStart(startIso) returns equal_pay at start + 9 months and hud at start + 18 months (AÜG section 8(4) equal pay and section 1(1b) maximum assignment duration, temporary-work agencies only; re-check the wording before you rely on it); REMINDER_WINDOWS_DAYS = [90, 30, 7]; classifyDeadline(dueIso, now) returns 'overdue' | 'due_7' | 'due_30' | 'due_90' | 'ok'. Keep all constants in one exported object with a comment: administrative reminder only, to be reviewed by a lawyer before it is presented as a rule (RDG). Month arithmetic must be safe at month end (31 January + 1 month) and in leap years. Dates are date-only strings with no timezone shifts. Test those cases.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-deadline-engine-core, open a pull request against main titled "feat(welcome-desk): worker deadlines table and deadline rules" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 5B: Стъпка 5б · Срокове: API и екран
- Branch: `feat/wd-deadline-engine-ui`
- Migration: няма
- Effort: M
- Prerequisite: 5а е мърджната и миграцията е приложена

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-deadline-engine-ui origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): worker deadlines API and case sheet section
PREREQUISITE: step 5a is merged and its migration is applied. Branch from the fresh origin/main.
BUILD:
1. app/api/horizon/welcome-desk/deadlines/route.ts: GET (by caseId, or all open ones of the user's organizations), POST, PATCH (status done or dismissed, new date). Use the user's OWN supabase client so RLS does the isolation; validate with deadline-rules.ts (kind, ISO date, note up to 500). Missing table gives 503 WORKER_DEADLINES_NOT_CONFIGURED. Tests for 401, 403, 400, 429, success, not-configured.
2. A "Deadlines" section in components/welcome-desk/manager/case-sheet.tsx: the list sorted by due date with a DeskStatusBadge per classifyDeadline() result (overdue = danger, due_7 = warning, due_30 = info, otherwise neutral), a small add form (kind select, date, optional assignment start that pre-fills equal_pay and hud through deriveFromAssignmentStart), and a "done" action. Strings in siteCopy bg and de. Show a short RDG note: administrative reminder, not legal advice.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (OpenCode on Windows, Git Bash only):
- NEVER use PowerShell Set-Content, Out-File or > redirection to write files: they corrupt Cyrillic and add a BOM. Write every file as UTF-8 WITHOUT BOM with your edit tool.
- After editing run: file messages/bg.json messages/de.json. It must say UTF-8 and must not say 'with BOM'.
- git diff --stat origin/main must match the real size of the change. A bg.json with about 1500 changed lines means mojibake: restore it (git checkout origin/main -- messages/bg.json) and redo the edit surgically.
- Commit, then git push -u origin feat/wd-deadline-engine-ui. Do NOT open a pull request.
- Print the branch name, the commit SHA and the validation output.
```

## 5C: Стъпка 5в · Срокове: напомняния и връзка с центъра
- Branch: `feat/wd-deadline-reminders`
- Migration: няма
- Effort: S
- Prerequisite: 2а, 4 и 5б са мърджнати

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-deadline-reminders origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): deadline reminders through the daily run
PREREQUISITE: steps 2a (adds the 'deadline_reminder' notification kind), 4 and 5b are merged.
BUILD:
1. lib/welcome-desk/deadline-reminders-run.ts + test: runDeadlineReminders(admin, now) selects open welcome_desk_worker_deadlines that are overdue or inside the 90, 30 or 7 day window (classifyDeadline), and calls dispatchWelcomeDeskNotification (lib/welcome-desk/notifications.ts) with kind 'deadline_reminder'. dedupeKey = "deadline:" + id + ":" + window ("overdue" counts as a window and repeats weekly with the ISO week). Recipients: listOrgAdminRecipients(organizationId). A missing table or kind returns null and never throws.
2. Hook into app/api/notifications/run/route.ts best effort (try/catch) and behind WELCOME_DESK_REMINDERS_ENABLED === "1", the same flag as step 2b. Do not edit workflows.
3. Feed the open deadlines into buildNextActions (lib/welcome-desk/next-actions.ts from step 4) as an extra input; update its tests.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-deadline-reminders, open a pull request against main titled "feat(welcome-desk): deadline reminders through the daily run" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 6A: Стъпка 6а · Personio: клиент и проверка на подписа (без мрежа)
- Branch: `feat/personio-client`
- Migration: няма
- Effort: M
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/personio-client origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: no new user-visible text in this step.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(integrations): Personio API client and webhook signature verification (feature flag)
VERIFIED on developer.personio.de (re-check each point before you code and note any difference in your report):
- Auth: POST https://api.personio.de/v2/auth/token, content type application/x-www-form-urlencoded, fields grant_type=client_credentials, client_id, client_secret and an optional space-separated scope. Only client_credentials is supported.
- Persons: GET https://api.personio.de/v2/persons needs scope personio:persons:read (limit 1 to 50, cursor, filters id, email, first_name, last_name, created_at, updated_at). Check the docs for the single-person endpoint GET /v2/persons/{id}.
- Webhooks: POST https://api.personio.de/v2/webhooks needs scope personio:webhooks:write (body: url (https), description, status ENABLED or DISABLED, auth_type NONE, TOKEN or CUSTOM, token, enabled_events). Event person.created has the body { company_id, occurred_at, payload: { person: { id } }, meta, event_name: "person.created" }.
- Delivery: POST, must be acknowledged with 2xx within 3 seconds, redirects are not followed, retries for up to 3 days, deliveries are signed with HMAC-SHA256 over the timestamp and the body with a shared secret. Read "Signature verification" on https://developer.personio.de/docs/webhooks for the exact header names and the signed string.
BUILD (no route, no database, no real network call in tests):
1. lib/integrations/personio/client.ts (import "server-only"): getAccessToken() cached until shortly before expiry; fetchPerson(id) returning only first name, last name, email, language and position or department if present. Env vars: PERSONIO_CLIENT_ID, PERSONIO_CLIENT_SECRET, PERSONIO_WEBHOOK_SECRET. isPersonioEnabled() is true only when FEATURE_PERSONIO_SYNC === "1" AND all three variables are set. Timeouts of 5 seconds, no secret in any log or error message.
2. lib/integrations/personio/webhook.ts: verifyPersonioSignature(rawBody, headers, secret, now) with node:crypto createHmac and timingSafeEqual and a 5 minute timestamp tolerance; parsePersonCreated(body) with strict validation (unknown shapes return null).
3. lib/integrations/personio/mapping.ts: personToCandidateInput(person) returns { name, role, site, language, contact } for welcome_desk_hiring_candidates (limits as in app/api/horizon/welcome-desk/hiring/route.ts POST: name, role, site up to 200, contact up to 320, language bg | ro | de). Data minimization: only name, email, language and position; never IBAN, social insurance number, birth date or address. Fallback role and site: "Personio import".
4. Tests with a mocked fetch: token caching, 401 handling, bad signature, replayed timestamp, malformed payload, disabled flag. Document the setup (env vars, the exact curl the operator runs to create the webhook, scopes) in docs/welcome-desk/PERSONIO.md.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/personio-client, open a pull request against main titled "feat(integrations): Personio API client and webhook signature verification (feature flag)" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 6B: Стъпка 6б · Personio: нов служител става кандидат „Наети“
- Branch: `feat/personio-webhook-route`
- Migration: 20261212160000_welcome_desk_integration_events.sql + rollback
- Effort: M
- Prerequisite: 6а е мърджната

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/personio-webhook-route origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: ONLY a NEW file supabase/migrations/20261212160000_welcome_desk_integration_events.sql (additive and idempotent: create table if not exists, drop policy if exists + create policy) PLUS a matching rollback supabase/rollback/20261212160000_welcome_desk_integration_events.rollback.sql (first line: -- Rollback for 20261212160000_welcome_desk_integration_events.sql. ; it drops only what the migration added). NEVER edit an existing migration. Every new table: enable row level security with explicit policies using private.has_org_role(organization_id, array['owner','admin',...]) as in 20261211000000_organization_member_management.sql; SECURITY DEFINER functions use set search_path = '' and revoke from public, anon. Add an RLS test supabase/tests/rls/<name>.sql (pattern of welcome_desk_checklist_due_assignee.sql: begin; fixtures; do $$ asserts $$; rollback) and ONE psql line for it in the step 'Run Welcome Desk RLS integration contracts' of .github/workflows/ci.yml (the only workflow edit allowed). NEVER apply a migration to any database: production migrations run only through horizon-apply-migration.yml after a backup, started by BuildingTeam. Code must survive a migration that is not applied yet: map PGRST202 / 42883 / 42P01 / PGRST205 to a clear 503 (see isMissingFunctionError in lib/welcome-desk/members.ts).
3. i18n: no new user-visible text in this step.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): Personio person.created webhook creates a hired candidate
PREREQUISITE: step 6a is merged. Branch from the fresh origin/main.
DB: table public.welcome_desk_integration_events (id uuid pk default gen_random_uuid(); organization_id uuid not null references public.organizations(id) on delete cascade; source text not null check (source in ('personio','join')); external_id text not null check (char_length(external_id) between 1 and 200); event_name text not null check (char_length(event_name) <= 100); status text not null default 'received' check (status in ('received','imported','skipped','failed')); candidate_id uuid references public.welcome_desk_hiring_candidates(id) on delete set null; error_code text; created_at timestamptz not null default now(); unique (source, external_id, event_name)). RLS: select for owner/admin only; revoke all from anon and authenticated, then grant select; writes only by service_role. RLS test included. Step 7b reuses this table with source 'join'.
CODE: app/api/horizon/welcome-desk/integrations/personio/webhook/route.ts, POST:
 1. 404 when !isPersonioEnabled() (step 6a). Read the RAW body with request.text(), verify the signature (401 if wrong), parse with parsePersonCreated.
 2. Insert the event row with the admin client; a unique violation means a duplicate delivery: return 200 without doing anything.
 3. Return 200 within 3 seconds: run the import with after() from next/server (Next 16.3.3). In after(): fetchPerson, map with personToCandidateInput, insert into welcome_desk_hiring_candidates with stage 'hired'. organization_id comes from env PERSONIO_ORGANIZATION_ID (a UUID) and owner_id is that organization's owner (organization_members, role owner). Then set the event to imported, skipped (already a candidate with the same contact in this organization) or failed (error_code only, no personal data).
 4. The candidate then appears in the "hired" column; the existing transition in app/api/horizon/welcome-desk/onboarding/route.ts (case, checklist and invite) starts onboarding. Do NOT change that route in this step.
Tests: bad signature, duplicate delivery, disabled flag, successful import, skipped duplicate, failed fetch. Rate limit per IP. Update docs/welcome-desk/PERSONIO.md with PERSONIO_ORGANIZATION_ID.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (OpenCode on Windows, Git Bash only):
- NEVER use PowerShell Set-Content, Out-File or > redirection to write files: they corrupt Cyrillic and add a BOM. Write every file as UTF-8 WITHOUT BOM with your edit tool.
- After editing run: file messages/bg.json messages/de.json. It must say UTF-8 and must not say 'with BOM'.
- git diff --stat origin/main must match the real size of the change. A bg.json with about 1500 changed lines means mojibake: restore it (git checkout origin/main -- messages/bg.json) and redo the edit surgically.
- Commit, then git push -u origin feat/personio-webhook-route. Do NOT open a pull request.
- Print the branch name, the commit SHA and the validation output.
```

## 6C: Стъпка 6в (по избор) · Автоматичен онбординг след Personio
- Branch: `feat/personio-auto-onboarding`
- Migration: няма
- Effort: M
- Prerequisite: 6б е тествана на живо с твое „да“

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/personio-auto-onboarding origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: no new user-visible text in this step.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): optional automatic onboarding for Personio hires
PREREQUISITE: step 6b works on the live site with a real Personio test account, and the owner said yes to automatic invites.
BUILD: extract the single Candidate to Onboarding transition from app/api/horizon/welcome-desk/onboarding/route.ts (it creates or recovers one canonical case, its checklist and its invite, and is retry-safe: already_onboarded, recovered, created) into lib/welcome-desk/onboarding-transition.ts WITHOUT changing its behaviour; the route calls the new function and its existing tests (onboarding-route.integration.test.ts) stay green unchanged. Then call it from the Personio import in 6b, only when env PERSONIO_AUTO_ONBOARD === "1" (default off). The invite link is never logged or returned to Personio. If extraction needs more than about 10 files or changes the route's responses, stop and report.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (OpenCode on Windows, Git Bash only):
- NEVER use PowerShell Set-Content, Out-File or > redirection to write files: they corrupt Cyrillic and add a BOM. Write every file as UTF-8 WITHOUT BOM with your edit tool.
- After editing run: file messages/bg.json messages/de.json. It must say UTF-8 and must not say 'with BOM'.
- git diff --stat origin/main must match the real size of the change. A bg.json with about 1500 changed lines means mojibake: restore it (git checkout origin/main -- messages/bg.json) and redo the edit surgically.
- Commit, then git push -u origin feat/personio-auto-onboarding. Do NOT open a pull request.
- Print the branch name, the commit SHA and the validation output.
```

## 7A: Стъпка 7а · JOIN: внос на наети кандидати (CSV) · ГОТОВО (PR #310)
- Branch: `feat/wd-hiring-csv-import`
- Migration: няма
- Effort: S
- Prerequisite: none

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/wd-hiring-csv-import origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: every new user-visible string goes into BOTH bg and de (worker-facing text also ro), in the place the screen already uses: manager screens use siteCopy in lib/welcome-desk/pilot-copy.ts, worker screens use workerCopy there, pages that use t.* use messages/de.json and messages/bg.json (control tower: lib/control-tower/copy.ts). Real Bulgarian, no German words in bg. Edit surgically with small inserts; never rewrite or reformat a whole JSON or copy file. Run pnpm i18n:check.
4. UI: reuse components/ui/desk.tsx (DeskCard, DeskPageHeader, DeskActionCard, DeskStatusBadge, DeskSectionHeader, DeskEmpty, deskPage, deskRail) and the light theme. No new UI library, no new dependency. New screens only as a ?view= of an allowed path; do not edit proxy.ts.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): CSV import of hired candidates (JOIN export)
CONTEXT (verified): hiring candidates live in welcome_desk_hiring_candidates (name, role, site up to 200 characters, contact up to 320, language bg | ro | de, stage new | screening | offer | hired | onboarding, owner_id, organization_id). app/api/horizon/welcome-desk/hiring/route.ts POST validates one candidate and loads the user's organizations with loadHiringOrganizations; the UI is components/welcome-desk/manager/hiring.tsx. JOIN API research result (docs.join.com, help.join.com, join.com/en/features/integrations): REST API v3 at https://api.join.com/v3 with a company token (Jobs, Applications, Candidates, Interviews, Users), available only on the Advanced and Enterprise plans; outbound webhooks are announced as "shipping soon"; Zapier and Make apps exist. So there is no push from JOIN to rely on yet.
BUILD:
1. lib/welcome-desk/hiring-import.ts + test (pure): parse CSV with columns name, role, site, language, contact; accept , or ; as delimiter (German Excel), strip a BOM, handle quoted fields and line breaks inside quotes, header names case-insensitive, at most 200 rows and 256 KB, apply the same limits as the POST route. Return { rows, rejected: [{ row, code }] }. Duplicates by contact inside the file are rejected.
2. app/api/horizon/welcome-desk/hiring/import/route.ts POST (text/csv body or multipart file): same auth and organization resolution as hiring/route.ts, insert accepted rows with stage 'hired' with the user's own client, skip candidates whose contact already exists in the organization. Response { imported, skipped, rejected }.
3. UI: an "Import CSV" button and a template download in components/welcome-desk/manager/hiring.tsx following dialogs.tsx. Strings in siteCopy bg and de. Guard against CSV injection: values starting with = + - @ are stored as plain text without that character.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/wd-hiring-csv-import, open a pull request against main titled "feat(welcome-desk): CSV import of hired candidates (JOIN export)" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```

## 7B: Стъпка 7б · JOIN: подписан webhook през Zapier или Make
- Branch: `feat/join-webhook-import`
- Migration: няма (ползва таблицата от 6б)
- Effort: M
- Prerequisite: 6б и 7а са мърджнати

```text
You are working on HORIZON (repo github.com/tarifberatung24-blip/VZGplattform: Next.js 16, next-intl de/bg, Supabase; Render auto-deploys main). Do exactly the one task below and nothing else.

READ FIRST: AGENTS.md and docs/agent-playbook/ (hard-rules.md, migrations.md, i18n.md, feature-checklist.md, testing.md, ui-design.md).

RULES (all mandatory)
1. Git: git fetch origin && git switch -c feat/join-webhook-import origin/main. Work only on this branch. At most about 10 files; if you need more, stop and tell me how to split the step.
2. Database: this step needs NO database change. If you believe it does, stop and tell me; do not write a migration.
3. i18n: no new user-visible text in this step.
5. API routes: copy the pattern of the existing routes in app/api/horizon/welcome-desk/ (createClient, 401/403/400, checkRateLimit or lib/rate-limit-durable.ts, Cache-Control no-store). Route tests for 401, 403, 400, 429, success and not-configured (mock server-only imports with vi.mock). Then run node scripts/api-catalog.mjs and commit lib/admin/api-catalog.generated.ts.
6. Security and privacy: no secrets in code (env vars only, never print them); no worker or customer data to any external LLM or third party; never store IBAN, Steuer-ID or SV-Nummer values (only the step status, see lib/welcome-desk/payroll.ts); administrative information only, no legal advice (RDG).
7. Honesty: never say a check passed unless you ran it. Paste the real output.

TASK: feat(welcome-desk): signed inbound webhook for JOIN hires via Zapier/Make
PREREQUISITE: steps 6b (table welcome_desk_integration_events) and 7a are merged.
BUILD:
1. app/api/horizon/welcome-desk/integrations/join/webhook/route.ts, POST. Disabled (404) unless FEATURE_JOIN_IMPORT === "1" and JOIN_WEBHOOK_SECRET is set (at least 32 characters) and JOIN_ORGANIZATION_ID is a UUID. Auth: headers x-horizon-timestamp and x-horizon-signature = "sha256=" + hex(HMAC-SHA256(secret, timestamp + "." + rawBody)); reject with 401 when the signature is wrong or the timestamp is more than 5 minutes off; compare with timingSafeEqual (see secretMatches in lib/affiliate/operator-auth.ts).
2. Body (validate by hand like hiring/route.ts): { applicationId, name, role, site, language, contact }. Dedupe through welcome_desk_integration_events (source 'join', external_id = applicationId, event_name 'application.hired'); a duplicate returns 200. Insert the candidate with stage 'hired' with the admin client, owner_id = the owner of JOIN_ORGANIZATION_ID. Store only these fields: no CV, no phone, no address.
3. Put the pure parts (signature check, body validation) in lib/integrations/join/webhook.ts with tests. Document in docs/welcome-desk/JOIN.md: the env vars, how to sign the request in Zapier/Make (Code step or a custom webhook module), and a sample payload. State clearly that JOIN's own API v3 is only available on its Advanced and Enterprise plans and that polling it is intentionally NOT implemented now.

VALIDATE and paste the REAL output of each command in your final report:
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm i18n:check
NODE_OPTIONS=--max-old-space-size=3072 pnpm build
git diff --stat origin/main
git log origin/main..HEAD --oneline
If you wrote a migration, also paste the result of replaying it on a disposable local PostgreSQL if one is available; otherwise write: not run, no database.

FINISH (Codex): commit with a clear message, push branch feat/join-webhook-import, open a pull request against main titled "feat(welcome-desk): signed inbound webhook for JOIN hires via Zapier/Make" whose body contains the pasted validation output. Do not merge. Do not touch any other branch.
```
