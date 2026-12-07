# PROJECT STATUS — VZGplattform

**Updated:** 2026-12-07
**Branch of record:** `main` (work in progress on `docs/workforce-metaview-rippling-handoff` / PR #256)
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
- Production build is not yet verified in this environment: previous `pnpm build` attempts were terminated with exit 143.
- Workforce Welcome Desk (PR #256 branch, `NOT APPLIED` to production): WD-01..WD-07 Wave 1+2 changes are present on this branch; WD-05 now includes manager upload/verify/delete UI, verification note/reason, exact missing regulated paper-form labels in the manager UI, and a provider-agnostic worker guidance/language bridge (`AI_BASE_URL`/`AI_API_KEY`/`AI_MODEL`, deterministic fallback) with canonical German legal notice (`NachwG §2(1)`, `SchwarzArbG §2a`). WD-06 adds a provider-agnostic AI document extraction/review runner (deterministic fallback), evidence/action/approval/outcome agent events, Decision Trail UI, Request review + manual Approve/Reject, and in-app/webhook/email notification dispatcher. No auto-reject, no ranking/scoring gate, no automatic candidate stage advance. Regulated-sector onboarding remains blocked until human-verified paper evidence exists.

## Branch audit / Одит на клоновете

- On the 2026-12-06 snapshot, all **24 remote branch refs** were reviewed; merged/duplicate refs were cleaned up as recorded below.
- Deleted **13 remote refs**: 12 whose tip exactly matched a merged PR head, plus one duplicate alias. Deleted **3 corresponding local refs**.
- **11 remote refs remain** including `main`: 2 branches with open PRs (#251 and #248), 1 closed unmerged PR branch (#214), and 7 branches with unique or divergent changes retained for review.

## Проверки за тази актуализация (2026-12-07, Workforce WD-05/WD-06 end-to-end pass + P0/P1 audit fixes, PR #256 branch)

- `pnpm typecheck` (`tsc --noEmit`) — PASS.
- `pnpm i18n:verify` (`i18n:check` + `i18n:unused` + `i18n:hardcoded` + `copy:lint`) — PASS (536 keys parity, 0 empty; hardcoded/copy lint OK).
- `pnpm harness` (`map:build` + `typecheck` + `check-arch` + `test`) — PASS (exit 0) after P0/P1 fixes.
- Vitest: **270 test files passed, 1 skipped (271 files); 2,643 tests passed, 8 skipped (2,651 tests)**.
- Node tests: **199 passed, 0 failed**.
- `pnpm lint` / `pnpm build` — NOT RUN in this pass.
- P0/P1 fixes verified by tests/code: composite FK target unique constraint for `welcome_desk_candidate_documents` (`20261207140000` + corrective `20261207154000`); paper-signature guard no longer early-returns before ready-status human-verification check; RLS negative tests expect `insufficient_privilege` (42501) / guard `check_violation` (23514); storage object server-side MIME/size/SHA-256 verification before uploaded/ready/extract; content-verified extraction (no filename-only compliance event); single terminal review decision with 409 conflict on opposite approve/reject; atomic onboarding link (`is null` conditional update) prevents concurrent duplicate-link race.
- New/updated regression tests: `lib/welcome-desk/candidate-document-extraction.test.ts`, `lib/welcome-desk/candidate-document-extraction.integration.test.ts`, `lib/welcome-desk/decision-route.integration.test.ts`, `lib/welcome-desk/onboarding-route.integration.test.ts`, `lib/welcome-desk/candidate-documents-migration.contract.test.ts`, updated `app/api/horizon/welcome-desk/onboarding/route.test.ts` mock for `.is()`.
- Disposable-DB RLS execution — NOT RUN (no disposable Supabase DB in this environment).
- Production migrations/schema — `PRODUCTION_UNVERIFIED` / NOT APPLIED. Repo-only migrations: `20261207140000_welcome_desk_candidate_documents.sql` (fixed), `20261207150000_welcome_desk_candidate_document_verification_note.sql`, `20261207152000_welcome_desk_notifications.sql`, `20261207153000_welcome_desk_candidate_agent_event_types.sql`, `20261207154000_welcome_desk_candidate_documents_guard_fix.sql`.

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
