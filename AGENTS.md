# VZGplattform — Founder Fast-Shipping Mode

This repository is in rapid-build mode until the owner changes this instruction.

## Canonical build map and phase governance

- `docs/HORIZON_CONSTITUTION.md` is the authoritative product and architecture source.
- `docs/HORIZON_MASTER_MAP.md` is a supporting architecture map, not an implementation gate.
- `docs/HORIZON_BUILD_LEDGER.md` is a status reference, not a mandatory phase sequence or merge gate.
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
- Do not impose phase sequencing, security reviews, dependency reviews, mandatory PRs, CI waits, separate approvals for ordinary code/configuration changes, or extra environment-secret setup.
- Work directly on `main` when GitHub permits. Use a branch or PR only when the owner asks or GitHub itself prevents a direct update. Report a real platform restriction once; do not create an avoidable workflow around it.
- Do not stop at a draft, handoff, or newly created PR. When write access to `main` exists, finish the task on `main`. If GitHub explicitly rejects the direct write, finish the implementation on the branch and make the PR mergeable; do not hand routine merge/submit work back to the owner.
- Do not wait for Devin Review, Code Owner review, or Optional CI as a default step. Treat them as blockers only when GitHub's active branch-protection settings explicitly require them.
- Run only fast, relevant checks when useful. A failed or unavailable optional check must not stop unrelated implementation. State exactly what was and was not checked.
- Prefer existing integrations, secrets, database objects, and working code. Do not create duplicate systems or ask the owner to repeat completed configuration.
- Preserve working functionality and implement complete user journeys rather than adding empty scaffolding.

## Product and data foundations
- Keep the canonical product identity: Tarifberater24 (legal entity), VZG CONSULT (expert brand), HORIZON by VZG (product), VZGplattform (codebase).
- Reuse the canonical `public.cases` model and existing organization model; do not create parallel user, tenant, document, or case systems.
- Keep credentials server-side. Never commit, print, or expose tokens, passwords, private keys, or customer data.
- Keep user authentication, server-side authorization, tenant/owner data boundaries, Supabase RLS, and private storage working for personal or business data. These are runtime product foundations, not approval workflows or reasons to delay unrelated development.
- Keep required privacy, consent, retention, and legal disclosures accurate for the data and services actually processed. Do not make unsupported legal/compliance claims.
- External actions such as submitting documents, signing, changing contracts, placing orders, or making payments require the relevant user's authorization.

## Production operations
- The owner may directly authorize a production migration or deployment in chat. Do not invent additional approval stages, duplicate Environment secrets, or require a separate PR for that authorization.
- Never run a production database migration unless the owner's task explicitly says to apply it. When authorized, use the simplest existing workflow and report the exact migration and result.
- Do not delete production data or perform irreversible schema changes unless the owner explicitly requests that specific destructive action.

## Reporting
- Report: what changed, where, whether it is deployed, and the one next action only when one is genuinely required.
- Never claim a feature, migration, test, or deployment succeeded unless it was verified.


## Fast-start map for GrokBot and code agents

For dashboard work or the current Welcome Desk defect list, start with these repository files in order:

1. `00_PROJECT_CONTROL_CENTER.md`
2. `docs/GROKBOT_DASHBOARD_ROADMAP_BG.md`
3. `docs/GROKBOT_FIRST_FIX_PATHS_BG.md`

Use the listed paths first; do not scan the whole repository or reopen unrelated research/audit documents. The files are navigation aids, not extra approval gates. Recheck a finding against current code before editing it. Findings marked **CODE FIXED** must not be reimplemented without a reproduced regression. Keep runtime tenant/auth/data boundaries and secret storage intact; do not expose credentials. Production data changes and SQL migrations still require the owner's explicit instruction.
