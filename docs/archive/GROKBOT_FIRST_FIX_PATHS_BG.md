> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# GROKBOT — FIRST FIX PATHS / DEFECT REGISTER
## WELCOME DESK + PRODUCTION READINESS · ORDERED FOR LOW TOKEN USE

**Source audit:** owner-uploaded \`Резюме (BG).txt\`, read-only Production snapshot from 2026-12-08 22:35–22:50 Europe/Sofia.  
**Code cross-check:** GitHub \`main\` at \`0c394e1df11a3dfd5d7bbb7550394b23d6891903\`, checked 2026-12-09.  
**Important:** Production has not been re-queried as part of this documentation task. A code fix on \`main\` does not prove that the fix or migration is live.

---

## 0. HOW GROKBOT MUST USE THIS FILE

1. Find the requested ID below.
2. Open only the listed files first.
3. Reproduce the issue or inspect the exact code branch.
4. If status says **CODE FIXED**, do not rewrite it; verify runtime only if needed.
5. Make the smallest complete fix and add/update its focused test.
6. Do not perform destructive data cleanup or Production migrations unless the owner specifically authorizes that operation.

**Order for first working pilot:** H1 migration state → M5 lead capture → H4 orphan records/invites → M4 request/header handling → C1 fresh employer onboarding E2E → H2 chat E2E. H3/M1 integrity migration follows H1 in timestamp order. The order below distinguishes code fixes from live Production work.

## 1. STATUS KEY

- **OPEN — CODE:** source change required.
- **OPEN — PRODUCTION:** code exists but live database/configuration must be checked or updated.
- **CODE FIXED — VERIFY:** current \`main\` already contains the intended code correction; no duplicate implementation.
- **CONDITIONAL:** applies only when the optional feature/provider is enabled.
- **HYPOTHESIS:** not proven; verify before coding.

## 2. P0 — FIRST PILOT BLOCKERS

### H1 — Migration / payroll handoff integrity
**Status:** OPEN — PRODUCTION. Migration files are in current \`main\`; live application status is not freshly verified.

**Open these paths first:**
- \`.github/workflows/horizon-apply-migration.yml\`
- \`scripts/ci/migration-dry-run.sh\`
- \`scripts/ci/plan-pending-migrations.mjs\`
- \`supabase/migrations/20261208100000_welcome_desk_checklist_due_assignee.sql\`
- \`supabase/migrations/20261209090000_welcome_desk_consent_and_trail_integrity.sql\`
- \`lib/welcome-desk/payroll-server.ts\`

**Known sequence:**
1. \`20261208100000_welcome_desk_checklist_due_assignee.sql\` — due date, assignee and server-only payroll handoff fact guard.
2. \`20261209090000_welcome_desk_consent_and_trail_integrity.sql\` — Art. 9 consent guard and Decision Trail actor guard.

The uploaded audit found the first migration missing in Production. A later read-only ledger audit in the working session reported two pending migrations. Neither statement is a fresh 2026-12-09 Production ledger check.

**Current workflow facts:** \`horizon-apply-migration.yml\` uses existing Repository Secret \`VZG_DB_PASSWORD\` and the Supabase session pooler. It does not currently reference \`PRODUCTION_DB_READ_URL\` and does not contain a backup job. Do not tell the owner to recreate \`PRODUCTION_DB_READ_URL\` just to satisfy an obsolete workflow path.

**GrokBot task:** verify current pending ledger using the existing read-only access if available; check whether the migration apply workflow is the intended route; validate in disposable PostgreSQL. Do not apply a Production migration without the owner's explicit instruction.

### M5 — Lead form can reject valid-looking submissions
**Status:** OPEN — CODE / PRODUCTION configuration.

**Paths:**
- \`app/api/leads/route.ts:11\` — Zod currently accepts up to 5,000 characters.
- \`.env.example\` — optional \`LEAD_NOTIFY_EMAIL\` and \`HORIZON_SMTP_*\` configuration.
- \`README.md\` — runtime environment reference.

The uploaded audit reports a Production database constraint of 4,000 characters. Align API validation to the actual DB constraint (4,000) and add a focused boundary test. Confirm the owner notification path and whether SMTP + \`LEAD_NOTIFY_EMAIL\` are configured; do not claim delivery merely because an email helper exists.

**Acceptance:** 4,000 characters accepted; 4,001 rejected at validation (no database 500); successful lead is persisted; owner notification outcome is observable.

### H4 — Orphan Welcome Desk cases and live invites
**Status:** OPEN — PRODUCTION DATA REVIEW.

**Paths:**
- \`docs/welcome-desk/TENANT-MAPPING-AUDIT-RESULTS-2026-12-08.md\`
- \`app/api/horizon/welcome-desk/messages/route.ts\`
- \`app/api/horizon/welcome-desk/checklist/route.ts\`
- \`lib/welcome-desk/invite.ts\`
- \`lib/welcome-desk/server-access.ts\` (inspect exact current mapping before changing it)

**Last uploaded snapshot:** 3 Welcome Desk cases had no organization; 18 checklist rows were attached to orphan cases; 3 worker-originated site messages were recorded; 1 hiring candidate had no organization; 3 unexpired invites pointed to orphan cases. The report described 25 orphan records overall. These are dated counts, not guaranteed current counts.

**GrokBot task:** first produce a read-only case-by-case mapping proposal: case ID, owner, related checklist/message/candidate/invite counts, and proposed organization/closure action. Expire the three orphan invites only after mapping and explicit instruction. Do not delete cases, messages, candidate records or documents as a cleanup shortcut.

### M4 — Missing HTTP response headers and invite token in URL
**Status:** OPEN — CODE.

**Paths:**
- \`next.config.mjs\` — global response headers configuration.
- \`components/welcome-desk/worker-join.tsx:70-72\` — worker invite token is placed in the request URL.
- \`app/api/horizon/welcome-desk/messages/route.ts\` — token-based message access.
- \`app/api/horizon/welcome-desk/invite/[token]/documents/route.ts\` — token-based document upload.

**GrokBot task:** add the required baseline response headers; remove query-string token transport where a compatible body/header flow can be implemented; keep invite-token validation and hashed storage behavior intact. Update the worker client and endpoint together.

## 3. ALREADY IMPROVED IN CURRENT MAIN — DO NOT REBUILD

### H2 — Worker chat rate-limit collision
**Status:** CODE FIXED — VERIFY runtime only.

Evidence in current \`main\`:
- \`app/api/horizon/welcome-desk/messages/route.ts:46\` — separate \`worker-read\` bucket.
- \`app/api/horizon/welcome-desk/messages/route.ts:174\` — separate \`worker-write\` bucket.
- \`app/api/horizon/welcome-desk/messages/route.ts:189\` — separate manager bucket.
- \`components/welcome-desk/worker-join.tsx:34\` — polling set to 10 seconds.

The old audit described a shared bucket and 3-second polling. That implementation has already changed. Do not reapply the same fix. Validate a worker can send messages continuously and the manager receives them.

### C1 — Employer company onboarding entry
**Status:** CODE FIXED — VERIFY Production E2E.

Current paths:
- \`app/[locale]/welcome-desk/standort/page.tsx:22-26\`
- \`components/welcome-desk/create-organization-panel.tsx\`
- \`app/api/horizon/welcome-desk/organization/route.ts\`
- \`supabase/migrations/20261112090000_horizon_organizations_rls.sql\` — existing organization model/RPC.

Current \`main\` renders \`CreateOrganizationPanel\` for a signed-in user with no membership and calls the existing \`create_organization\` RPC. The uploaded audit's 0 organizations was a Production count, not proof the current UI is missing.

**GrokBot task:** do not implement a second org-creation system. Verify fresh-user path: sign up → create company → owner membership → open Standort dashboard → invite staff. Record the exact failure if any.

## 4. P1 — DATA INTEGRITY AND CORE AI FLOW

### H3 — Worker Art. 9 consent could be forged by HR
**Status:** OPEN — PRODUCTION until migration 20261209090000 is confirmed applied.

**Paths:**
- \`lib/welcome-desk/invite-upload.ts:135-144\`
- \`supabase/migrations/20261209090000_welcome_desk_consent_and_trail_integrity.sql:8-45\`
- \`app/api/horizon/welcome-desk/invite/[token]/documents/route.ts\`

The migration installs a database trigger refusing authenticated-session writes to the worker consent fact; the service-role invite flow remains the writer. Verify Production ledger and run the focused RLS regression test after authorized rollout.

### M1 — Decision Trail actor can be forged
**Status:** OPEN — PRODUCTION until migration 20261209090000 is confirmed applied.

**Paths:**
- \`supabase/migrations/20261209090000_welcome_desk_consent_and_trail_integrity.sql:47-97\`
- \`app/api/horizon/welcome-desk/candidates/[id]/agent-events/[eventId]/decision/route.ts\`
- \`lib/horizon/agent-runs/**\` (only if the actual event path is shared; inspect before modifying).

The migration guard forces session-role event actor to \`auth.uid()\` and checks \`approval.approved_by\`. Do not build a parallel audit table.

### M2 — Case Assistant scope guard checks only the last user turn
**Status:** OPEN — CODE.

**Path:** \`app/api/horizon/cases/[id]/assistant/route.ts:78-103\`

The current implementation classifies \`lastUser\`, then forwards the client-supplied \`messages\` array. The audit demonstrated that earlier user turns and client-supplied assistant turns can influence context.

**GrokBot task:** classify every user turn; discard client-supplied assistant/system turns; rebuild trusted conversation history server-side; preserve the existing scope guard and disclosure headers. Add tests for multi-turn bypass.

### M3 — Document AI redirect and personal-data handling
**Status:** CONDITIONAL — only when document AI is enabled.

**Path:** \`lib/welcome-desk/candidate-document-extraction.ts:310\`

The audit found a direct \`fetch()\` to the AI endpoint without \`redirect: "error"\` and noted raw CV/ID excerpts. Apply the shared hardened AI client pattern, block redirects, and redact unnecessary ID numbers before enabling this route. Verify \`WELCOME_DESK_DOCUMENT_AI_ENABLED\` and the allowlist before spending time here.

### H5 — German B2B legal pack incomplete
**Status:** OPEN — PRODUCT/LEGAL CONTENT.

**Paths / surfaces:**
- \`/de/avv\` and \`/bg/avv\` — were 404 in the uploaded audit.
- \`/de/datenschutz\` — existing privacy page to extend.
- \`lib/legal-profile.ts\` — legal entity/profile source cited by the audit.
- \`docs/WELCOME_DESK_BUILD_02_SAFETY_REQUIREMENTS.md\` — existing Welcome Desk requirements.

Deliver AVV, current subprocessor list (Supabase, Render, Cloudflare, AI provider(s), SMTP where used), employee/applicant data disclosures and business contact details. This is not a reason to block building the dashboard UI. AVV/legal text needs qualified review before a German B2B commercial rollout.

## 5. P2 — OPERATIONS AND CUSTOMER EXPERIENCE

| ID | Status | Exact starting paths | First action |
|---|---|---|---|
| M6 Notifications not visible | OPEN — UI | \`lib/welcome-desk/notifications.ts\`, \`components/welcome-desk/manager/**\`, \`supabase/migrations/**\` | Add manager inbox using existing notifications model; show delivery/skipped state. |
| M7 Worker upload attributed to HR | OPEN — CODE | \`lib/welcome-desk/invite-upload.ts:146-153\` | Record worker-invite actor type/token hash and check audit insert errors. |
| M8 CI runs only part of RLS suite | OPEN — TESTS | \`.github/workflows/ci.yml\`, \`tests/rls/**\`, \`supabase/tests/**\` | Inspect current suite names; add the missing focused suites without making full CI a gate for unrelated work. |
| M9 Translation provider inactive | HYPOTHESIS | \`app/api/horizon/welcome-desk/guidance/route.ts\`, provider resolver under \`lib/welcome-desk/**\`, Render Environment | Verify provider status and live RO response first; do not assume a missing key. |

## 6. P3 — LOW-PRIORITY BACKLOG

| ID | Issue | Starting path |
|---|---|---|
| L1 | Checklist status update may clear note | \`app/api/horizon/welcome-desk/checklist/route.ts\` |
| L2 | Public guidance limiter trusts forwarded IP and response caching is absent | \`app/api/horizon/welcome-desk/guidance/route.ts\` |
| L3 | Invite revocation / TTL behavior | \`lib/welcome-desk/invite.ts\` |
| L4 | In-memory per-process rate limiter | \`lib/rate-limit.ts\` |
| L5 | Upload quota / duplicate consent facts | \`app/api/horizon/welcome-desk/invite/[token]/documents/route.ts\`, \`lib/welcome-desk/invite-upload.ts\` |
| L6 | Dual lockfile / stale npm lock | \`package-lock.json\`, \`pnpm-lock.yaml\` |
| L7 | Foreign-key indexes / duplicate index / policy overlap | relevant Welcome Desk migrations under \`supabase/migrations/**\`; use the latest advisor result |
| L8 | Welcome Desk module detection uses title prefix | \`lib/welcome-desk/access.ts\` |
| L9 | Leaked-password protection setting | Supabase Auth project settings |
| L10 | Romanian \`/ro/welcome-desk\` redirect target | \`proxy.ts\`, \`lib/navigation/legacy-redirects.ts\` |
| L11 | Landing-page second Tab focus target | Welcome Desk landing UI and its keyboard test |
| L12 | Invite expiry source of truth | \`lib/welcome-desk/invite.ts\` |

---

## 7. EXECUTION ORDER FOR THE FIRST WORKING PILOT

1. **H1:** verify live migration ledger; apply the first pending migration only after explicit authorization. Then check whether the second migration is next.
2. **M5:** fix the 5,000 vs 4,000 character mismatch and verify lead notification.
3. **H4:** map orphan records read-only; resolve invites/data only after owner chooses the mapping.
4. **M4:** implement headers and stop sending invite tokens in query strings.
5. **C1:** E2E-test company creation and staff onboarding; do not rewrite existing UI.
6. **H2:** E2E-test worker/manager chat; code correction already exists.
7. **H3 + M1:** verify and roll out \`20261209090000\` after the preceding migration.
8. **M2:** fix multi-turn scope guard.
9. **H5 / M6 / M7:** complete legal pack, manager inbox and accurate worker audit attribution.
10. P3 only after a real pilot needs it.

## 8. REPORT FORMAT FOR EVERY GROKBOT TASK

\`\`\`text
Finding ID:
Current reproduction:
Files inspected:
Files changed:
What changed:
Focused test/check:
Production touched? YES / NO
Remaining verified issue:
\`\`\`

Do not repeat a resolved finding. Do not report a migration as applied without reading the Production ledger after the migration.
