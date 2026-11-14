# Claude Code instructions

Read `AGENTS.md` first. It is the single source of truth for repository-wide rules.

- Follow the owner's request and keep the change limited to its stated scope.
- Load only the code and documentation relevant to the task.
- Do not require phase declarations, context-loader scripts, or legacy workflow checklists.
- Claude-specific hooks and permissions remain in `.claude/settings.json`; do not bypass them.
- Never read secrets or customer data. Do not change production infrastructure, environment variables,
  database schema/RLS, or deploy without the owner's explicit approval.
- Report only checks actually run. Use the concise report format defined in `AGENTS.md`.
