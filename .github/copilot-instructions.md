# GitHub Copilot instructions

Read `/AGENTS.md` first for mandatory repository-wide workflow and engineering-safety rules.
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
