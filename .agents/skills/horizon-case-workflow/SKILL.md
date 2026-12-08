---
name: horizon-case-workflow
description: Implement or audit owner-scoped HORIZON case workflows with clear status and approval boundaries. Use for cases, tasks, correspondence, deadlines, or owner-scoped workflow changes.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for cases, tasks, correspondence, deadlines, or owner-scoped workflow changes.

## When not to use

- The legacy `platform_*` surface (bridge it, never rebuild it).
- Features with no case or owner-scoping concern.

- Use `public.cases` as the canonical model and enforce owner scoping with authenticated identity.
- Define state transitions and reject invalid transitions deterministically.
- Keep analyze, explain, review, approve, execute, and monitor as distinct stages.
- Show who can act, what is pending, and what evidence supports the next action.
- Add authorization tests for owner, other user, unauthenticated, and missing-record paths.
- Do not delete or destructively migrate the preserved `platform_*` compatibility surface.

## Gotchas

- `cases.horizon_status` is advanced **only** through `CaseEngineRepository.advanceTo`
  (`lib/horizon/case/repository.ts`), which walks the transition table via `caseAdvancePath`. Never write
  `horizon_status` directly.
- Callers pass the status an *artefact* implies (`collecting_data`, `draft_ready`, `approved`,
  `action_ready`), not the next status they want. Advancement is forward-only, so re-saving a draft or
  resending cannot regress a case.
- `complete` and `reopen` are the only user-driven moves and live in
  `lib/horizon/case/closure-actions.ts`.
- If you add an engine event that should move a case, add its target to `CASE_ADVANCE_TARGETS` in
  `lib/horizon/case/lifecycle.ts`; a test in `advance.test.ts` proves every target is reachable from a
  fresh case.
