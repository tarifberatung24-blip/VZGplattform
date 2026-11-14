# GitHub Copilot instructions

Repository-wide rules are defined only in `/AGENTS.md`. Read that file first.

- Inspect the relevant implementation before editing.
- Change only what the user requested; preserve unrelated work.
- Load only task-relevant documentation. Do not require legacy phase files or workflow checklists.
- Never read secrets or customer data.
- Do not change production infrastructure, environment variables, database schema/RLS, or deploy
  without the owner's explicit approval.
- Report checks actually run and clearly identify anything not run.
