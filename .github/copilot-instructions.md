# GitHub Copilot instructions

Repository-wide rules are defined only in `/AGENTS.md`. Read that file first.

- Inspect the relevant implementation before editing.
- Change only what the user requested; preserve unrelated work.
- Load only task-relevant documentation. Do not require legacy phase files or workflow checklists.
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
