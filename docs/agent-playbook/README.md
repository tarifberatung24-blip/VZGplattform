# Agent playbook — lessons from real reviews

This folder stores what the stronger reviewing agents learned while reviewing and fixing
work in this repository, so that every coding agent (OpenCode, Cline, Hermes, ChatGPT, and
others) can reuse it. Start with the root [`AGENTS.md`](../../AGENTS.md), then read the file
below that matches your task.

| File | Read it when… |
|---|---|
| [hard-rules.md](hard-rules.md) | Always. What must never be changed or committed. |
| [workflow-for-weak-agents.md](workflow-for-weak-agents.md) | Starting any task: worktree, scope, checks, PR. |
| [routing-and-proxy.md](routing-and-proxy.md) | Adding or linking a page/route. |
| [i18n.md](i18n.md) | Changing any user-visible text (de/bg). |
| [testing.md](testing.md) | Writing or running tests; reporting results. |
| [security.md](security.md) | Touching auth, organizations, memberships, roles, API routes. |
| [common-bugs.md](common-bugs.md) | Before deleting exports, formatting dates, editing legal text, reporting numbers. Also the list of mistakes weaker agents made. |
| [feature-checklist.md](feature-checklist.md) | Building any feature end to end: plan, tests, checks, PR, merge, deploy check. |
| [migrations.md](migrations.md) | A change needs a database migration, or you are asked to apply one. |
| [tenant-and-agency-model.md](tenant-and-agency-model.md) | Organizations, workers, staff, the Agency tab, team management. |
| [ai-features-letter-explainer.md](ai-features-letter-explainer.md) | Any feature where AI reads a user's document (schema, dates, storage, rate limit, logs). |
| [ui-design.md](ui-design.md) | Building or redesigning dashboard / Welcome Desk screens. |

Related repo knowledge (do not duplicate it here): `.agents/skills/` holds the canonical
Agent Skills (mirrored to `.claude/skills/` and `.clinerules/skills/`), and
`AGENTS.md`, `docs/REPO_MAP.md`, `.github/copilot-instructions.md`, and `CLAUDE.md` plus the current code are the operational source of truth. The Constitution, Master Map, and Build Ledger are legacy context-loader inputs only.

## How to add a lesson

Add it to the matching file (or create a new focused file and link it in the table above).
Use this template, keep it short, and cite a real PR or commit:

```markdown
### Short title (PR #NNN)
- **Symptom:** what the user or reviewer saw (error, 404, broken build, wrong text).
- **Root cause:** the exact code/file that caused it.
- **Rule:** the one sentence an agent must follow next time.
- **Example:** PR #NNN or commit sha, plus the file path that shows the fix.
```

Rules for lessons: only record things that actually happened and were verified; use real
file paths that exist on `main`; no secrets, credentials or customer data.
