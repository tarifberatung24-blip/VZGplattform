# GitHub Copilot instructions

Read `/AGENTS.md` first for mandatory repository-wide workflow and engineering-safety rules.
Lessons from past reviews are in `/docs/agent-playbook/` (start with its `README.md`).
Before proposing or changing HORIZON product behavior, read the complete
`docs/HORIZON_CONSTITUTION.md`; it is authoritative for product identity, workspace boundaries,
and non-negotiable product/architecture invariants.

- Inspect the relevant implementation before editing.
- Change only what the user requested; preserve unrelated work and existing runtime/database contracts.
- Load only task-relevant supporting documentation. The Constitution and AGENTS are not optional.
- Do not treat historical identifiers, old route names, or archived plans as permission to change
  product identity or remove compatibility behavior.
- Never read secrets or customer data.
- Do not change production infrastructure, environment variables, database schema/RLS, or deploy
  without the owner's explicit approval.
- Report checks actually run and clearly identify anything not run.

## Welcome Desk scoped guidance

When editing Welcome Desk files, also read:
- `/AGENTS.md`
- `docs/welcome-desk/METAVIEW_RIPPLING_INTEGRATION_AUDIT.md`
- `docs/welcome-desk/OPENCODE_COPILOT_HANDOFF.md`
- `.github/instructions/welcome-desk-integration.instructions.md`
- `docs/horizon-manager-ui-spec.md` and the current implementation/migrations for the touched path.

The scoped instructions define tenant, candidate, case, checklist, invite, Live Ops, Agent Runs,
consent and review boundaries. Verify the current branch code before relying on an audit statement.
