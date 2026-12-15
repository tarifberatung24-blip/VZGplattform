> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# PROJECT STATUS — VZGplattform

**Updated:** 2026-12-08
**Branch of record:** `main` (`c47aa217`)
**Product direction:** CONTROL → OPTIMIZE → CAPITAL

## Platform / Платформа

VZGplattform is the codebase for **HORIZON by VZG**, a B2B + B2C SaaS operating system for financial and administrative workflows. B2C supports individuals; B2B provides business workspaces and team operations. The platform connects cases, documents, contracts, deadlines, workflows and human approvals while keeping business rules in domain modules.

VZGplattform е кодовата база на **HORIZON by VZG** — B2B + B2C SaaS операционна система за финансови и административни процеси. B2C обслужва физически лица, а B2B предоставя работни пространства за бизнеси и екипи. Платформата свързва случаи, документи, договори, срокове, процеси и човешки одобрения; бизнес правилата остават в домейн модулите.

## Technology / Технологии

- Next.js 16.3.3 (App Router), React 19, TypeScript 5.7
- Tailwind CSS 4, Base UI primitives, localized BG/DE interface
- Node.js 22 (`.nvmrc`; package engine `>=22.13 <23`)
- pnpm 10.34.9
- Supabase for authentication, data and storage; Vitest for tests

## Completed / Завършено

- New morphing SaaS OS shell sidebar: 68px collapsed / 280px expanded desktop modes, warm frosted surface, active-tab rail merge, workspace switcher, search, mobile drawer and badge-compatible notification mailbox.
- `components/ui/sidebar.tsx` is now a 26-line compatibility wrapper; the sidebar implementation is split into `components/saas-shell/` modules under the 250-line limit.
- Added `framer-motion` for purposeful sidebar morphing and layout animation.
- Repository-wide agent instructions now include mandatory Anti-AI Design and Editorial Premium rules for UI work.
- Repository business logic split into **8 domain modules**, with an architecture check and a size ratchet.
- Interactive **3D code map** and dependency graph are generated from source imports.
- Cleanup removed **39 confirmed unreachable UI components** and **8 unused dependencies**; locale/UI copy was trimmed without removing dynamic action labels.
- Cleanup and Codespaces build-heap change are merged into `main`.
- Production build: earlier local `pnpm build` attempts were terminated with exit 143; GitHub Actions CI #756 (PR check) and #757 (main push after merge) both completed the production build successfully.
- Workforce Welcome Desk (PR #256 merged into `main` on 2026-12-07; merge commit `4b2670bb21664bc41862aaa20bc6eacb35ee3531`; Production migrations applied and verified by workflow #47934121520): WD-01..WD-07 Wave 1+2 are now in `main`. WD-05 includes manager upload/verify/delete UI, verification note/reason, missing regulated paper-form labels and worker guidance/language bridge with deterministic fallback and canonical German legal notice (`NachwG §2(1)`, `SchwarzArbG §2a`). WD-06 adds candidate-document extraction/review, evidence/action/approval/outcome agent events, Decision Trail, manual Approve/Reject and notifications. Document APIs re-download and validate byte count, SHA-256 and actual PDF/JPEG/PNG signatures; PDF.js parses PDF text. Optional Tesseract OCR requires pre-provisioned local language files and has not yet passed representative-file acceptance. External AI document processing is OFF by default and requires explicit enablement plus an exact host allowlist. No auto-reject, ranking/scoring gate or automatic candidate stage advance. Regulated-sector onboarding remains blocked until human-verified paper evidence exists.
- Live Ops translation gate (branch `feat/welcome-desk-translation-gate`, not merged): worker message text is no longer forwarded to the shared AI provider by default. Forwarding requires `WELCOME_DESK_TRANSLATION_ENABLED=true` plus an exact host in `WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS`. **Production effect after merge:** if a provider is configured today, translation stops (original text shown) until both variables are set on Render after DPA review.
- Same branch (PR #263): `GET /api/horizon/welcome-desk/guidance` accepts `missing` only as canonical keys (`REGULATED_SECTOR_PAPER_FORMS` + `CHECKLIST_DOCUMENT_KEYS`); any unknown value returns `400 WELCOME_DESK_GUIDANCE_MISSING_INVALID` before the provider is called. The only caller (`worker-join.tsx`) sends `lang` only and is unaffected. All Welcome Desk provider calls use `redirect: "error"`, so a 3xx cannot move a request off the allowlisted host.

## Branch audit / Одит на клоновете

- On the 2026-12-06 snapshot, all **24 remote branch refs** were reviewed; merged/duplicate refs were cleaned up as recorded below.
- Deleted **13 remote refs**: 12 whose tip exactly matched a merged PR head, plus one duplicate alias. Deleted **3 corresponding local refs**.
- **11 remote refs remain** including `main`: 2 branches with open PRs (#251 and #248), 1 closed unmerged PR branch (#214), and 7 branches with unique or divergent changes retained for review.

## Проверки за Workforce Welcome Desk (2026-12-07; PR #256 merged into main)

- `pnpm typecheck` (`tsc --noEmit`) — PASS.
- `pnpm i18n:verify` (`i18n:check` + `i18n:unused` + `i18n:hardcoded` + `copy:lint`) — PASS (536 keys parity, 0 empty; hardcoded/copy lint OK).
- `pnpm harness` (`map:build` + `typecheck` + `check-arch` + `test`) — PASS (exit 0) after P0/P1 fixes.
- PR #256 merged into `main` at `4b2670bb21664bc41862aaa20bc6eacb35ee3531`; main push CI #757 — PASS.
- PR CI #756 — PASS. All required CI steps, including production build, completed successfully.
- Migration/RLS dry-run #38 — PASS. The RLS SQL file was actually run against the disposable migrated PostgreSQL database.
- Vitest: **270 test files passed, 1 skipped (271 files); 2,643 tests passed, 8 skipped (2,651 tests)**.
- Node tests: **199 passed, 0 failed**.
- Local `pnpm lint` / `pnpm build` were NOT RUN in the original manual pass; GitHub Actions CI #756 (PR) and #757 (main push) both completed lint, typecheck, tests, Agent Skills conformance, i18n checks and production build — all PASS.
- P0/P1 fixes verified by tests/code: composite FK target unique constraint for `welcome_desk_candidate_documents` (`20261207140000` + corrective `20261207154000`); paper-signature guard requires complete human verification before `ready`; server re-download checks exact bytes, SHA-256 and binary signatures (PDF/JPEG/PNG), not client MIME metadata; PDF.js text extraction with optional locally provisioned Tesseract OCR; candidate-document AI forwarding is OFF by default and requires exact hostname allowlisting; single terminal review decision returns 409 on opposite approve/reject; onboarding conditionally links the candidate before invite issuance.
- New/updated regression tests: `lib/welcome-desk/candidate-document-extraction.test.ts`, `lib/welcome-desk/candidate-document-extraction.integration.test.ts`, `lib/welcome-desk/decision-route.integration.test.ts`, `lib/welcome-desk/onboarding-route.integration.test.ts`, `lib/welcome-desk/candidate-documents-migration.contract.test.ts`, updated `app/api/horizon/welcome-desk/onboarding/route.test.ts` mock for `.is()`.
- Disposable-DB RLS execution — **PASS**, GitHub migration dry-run #38: full chain replayed in disposable PostgreSQL; corrective migration `20261207154000_welcome_desk_candidate_documents_guard_fix.sql` applied cleanly and idempotently after 78 prior migrations; `supabase/tests/rls/welcome_desk_candidate_documents.sql` executed successfully (SELECT isolation, tenant guard `23514`, RLS `WITH CHECK` `42501`, paper-signature readiness guard).
- Production migration ledger — **79 repository migrations verified**, through `20261207154000_welcome_desk_candidate_documents_guard_fix`; workflow #47934121520 applied pending migrations after disposable PostgreSQL replay, uploaded an encrypted backup and verified `/api/health` HTTP 200. This is separate from representative-file OCR acceptance and AI/DPA approval.


## Production tenant reconciliation (2026-12-08)

- **Read-only Production audit completed** using `docs/welcome-desk/tenant-mapping-audit.sql`.
- Canonical tenant catalog is currently empty: `organizations = 0`, `organization_members = 0`.
- **24 existing Welcome Desk records** require later review: 3 cases without `organization_id`, 18 checklist rows and 2 site messages inheriting the unassigned cases, and 1 hiring candidate without `organization_id` linked to one of those unassigned cases.
- No organization or membership evidence exists to support an assignment. The audit deliberately proposed **zero** organization IDs; all 24 records remain unchanged and require a verified organization plus explicit owner decision.
- Row-level output is not committed to Git. The repository stores only aggregate findings; the executable SQL returns technical UUIDs and membership evidence without customer names, contacts, message text or documents.
- Production sync workflow #47934121520 verified 79 repository migrations through `20261207154000`, uploaded the encrypted backup and received HTTP 200 from `/api/health`. Render's `Horizon` service is live on `main` commit `c47aa217efeb9dd1b3b0fa0ae930bfbdf5c18542`.

## Welcome Desk payroll handoff (2026-12-08, PR open — not merged, migration not applied)

- **Checklist due date + assignee (A):** additive migration `20261208100000_welcome_desk_checklist_due_assignee.sql` adds nullable `due_date` and `assignee_id` to the existing `welcome_desk_checklist_items`. A security-definer trigger allows only owner/admin/member of the case organization (or the owner of a private case) as assignee; workers are never assignable. Rollback in `supabase/rollback/`; disposable-DB test `supabase/tests/rls/welcome_desk_checklist_due_assignee.sql` runs in *Migrations dry run*. **Not applied to Production** — needs separate owner approval via *HORIZON Apply Migration*. Until then the UI shows a "after migration" hint and PATCH returns `WELCOME_DESK_STEP_META_UNAVAILABLE`.
- **Payroll-ready (B):** pure `lib/welcome-desk/payroll.ts`. Ready when Steuer-ID, SV-Nummer, Krankenkasse and Bankkonto are `done` and Anmeldung is `done` or `not_applicable`; Kindergeld never gates. Overdue = due date before today (Europe/Berlin) and not done / not applicable. No automation follows from it.
- **Human handoff + audit (C):** `GET/POST /api/horizon/welcome-desk/payroll-handoff`. Owner/admin only (`payroll_handoff` action), organization cases only, ready cases only. One-time record on existing `extracted_facts` (`welcome_desk_payroll_handoff`, unique `idempotency_key`); a DB trigger refuses that key for session roles, so only the server can create, alter or delete it. A mandatory `audit_events` entry `welcome_desk.payroll_handoff` is written; if it fails, the record is removed and the request fails. An admin who is not the case owner is stored with the real `actor_id` and the case in `metadata.caseId` (`case_id` null), because of the existing case/owner FK and actor constraint. An in-app notification goes to org owners/admins; `welcome_desk_notifications` has no inbox UI yet. No Steuer-ID, SV-Nummer or IBAN values are read or stored.
- **Printable summary (D):** `/[locale]/welcome-desk/standort/handoff/[caseId]` — server-rendered, same case authorization, print CSS.
- No new tables, roles, Stripe, DATEV API, ATS, OCR acceptance or self-service workspace registration. The first customer is provisioned through the owner-approved concierge process.

## Legacy modules / Стари модули

`scripts/check-arch.mjs` lists these `LEGACY_MAX_LINES` exceptions; refactor them incrementally below the 500-line limit:

| Module | Current legacy limit (lines) |
|---|---:|
| `components/guide/case-workspace.tsx` | 545 |
| `components/inkasso/inkasso-wizard.tsx` | 541 |
| `components/marketing/letter-envelope.tsx` | 533 |
| `components/ui/sidebar.tsx` | 726 |
| `components/vollmacht/vollmacht-center.tsx` | 683 |
| `components/welcome-desk/standort-panel.tsx` | 693 |
| `lib/admin/ui-copy.ts` | 578 |
| `lib/horizon/agent-runs/repository.ts` | 645 |
| `lib/horizon/ai/operating-agents.ts` | 586 |
| `lib/horizon/business-consultant/health-score.ts` | 534 |
| `lib/horizon/business-consultant/service.ts` | 612 |
| `lib/ratgeber/topics-authorities.ts` | 696 |
| `lib/ratgeber/topics-everyday.ts` | 555 |
| `lib/scanner/vision.ts` | 743 |
| `scripts/steward/report.mjs` | 542 |

These are tracked refactoring exceptions, not approval to remove functionality.
