# Claude Code instructions

Read `AGENTS.md` first for repository-wide execution, Git, and engineering-safety rules.
Lessons from past reviews (checks, routing, i18n, security, migrations, tenants, AI features, UI) are in
`docs/agent-playbook/` (start with its `README.md`). Rule order: owner's instruction, then
`docs/agent-playbook/hard-rules.md`, then everything else.
Before planning, proposing, or changing any HORIZON product behavior, read the complete
`docs/HORIZON_CONSTITUTION.md`. The Constitution governs product intent and architecture
invariants; `AGENTS.md` governs repository execution.

- Follow the owner's request and keep the change limited to its stated scope.
- Inspect the current implementation and load only task-relevant code and documentation.
- Do not require phase declarations, context-loader scripts, or legacy workflow checklists.
- This repository provides an optional Claude Code PreToolUse guard in
  `scripts/claude-guard.mjs`, covered by `scripts/claude-guard.test.mjs`. It is active only
  when a local Claude Code environment installs/configures it as a hook.
- The `.claude/` directory is gitignored and local to each developer; this repository does not
  contain a tracked `.claude/settings.json`. Do not assume project-level Claude settings exist
  or that the guard is installed. Preserve and obey the developer's locally configured permissions.
- Never read secrets or customer data. Do not change production infrastructure, environment
  variables, database schema/RLS, or deploy without the owner's explicit approval.
- Report only checks actually run. Use the concise report format defined in `AGENTS.md`.
