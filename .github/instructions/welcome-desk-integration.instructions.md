---
applyTo: "app/api/horizon/welcome-desk/**/*.ts,components/welcome-desk/**/*.tsx,lib/welcome-desk/**/*.ts,supabase/migrations/*welcome_desk*.sql,supabase/tests/rls/welcome_desk*.sql,docs/welcome-desk/**/*.md"
---

# HORIZON Welcome Desk integration rules

Before changing scoped files, read:
- `/AGENTS.md`
- `docs/REPO_MAP.md`
- `docs/horizon-manager-ui-spec.md`
- the current implementation and relevant migration files for the touched path.

Historical audits and handoffs are in `docs/archive/welcome-desk/`; they are context only,
not current task instructions or production-state evidence.

Preserve these contracts:
- organizations + organization_members are the canonical tenant model.
- public.cases is the canonical case spine; cases.organization_id is the tenant link.
- welcome_desk_checklist_items and welcome_desk_site_messages are case-bound child data.
- HR owner/admin can manage Hiring; HR member can manage allowed case/Live Ops work; worker access is token-based, not agency staff.
- Do not use site messages for CVs or interview transcripts.
- Candidate has no current CV document/evidence relation; source_documents is case-bound.
- Do not assume detected_lang is implemented; the current message contract is limited to bg/ro/de.
- Agent Runs has no current candidate lifecycle event or candidate reference.
- Do not add a second tenant model or parallel onboarding engine.

Treat all findings in the audit as either confirmed code facts, documentation drift, unverified production state, or review findings requiring tests. Do not convert an unverified finding into a claim of exploit. Do not infer production migration state from repository migrations.

AI candidate review must remain an explainable draft with evidence references and explicit HR review. It must not automatically reject candidates or mutate candidate stages. Do not call external ATS APIs unless vendor documentation, auth requirements, and a sandbox path are verified.

For every schema/RLS change:
- add migration and disposable-DB tests;
- test owner/admin/member/worker and cross-organization cases;
- include direct DB negative tests, not only API tests;
- preserve consent checks for Krankenkasse / health-data flows;
- document production apply as a separate owner-approved operation.

Before finishing, report exact files changed, tests actually run, unrun checks, production state, and unresolved blockers. No invented pricing or financial projections.
