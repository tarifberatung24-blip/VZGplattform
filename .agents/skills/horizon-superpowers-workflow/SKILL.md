---
name: horizon-superpowers-workflow
description: Use a disciplined specification, implementation, test, review, and verification loop for HORIZON engineering tasks.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.1.0"
---

Use this workflow for meaningful implementation work:

## When not to use

- A trivial, single-step edit.

1. Clarify the outcome, constraints, active phase, allowed files, and frozen systems.
2. Inspect the existing implementation and write a short acceptance specification.
3. Break the work into the smallest independently verifiable tasks.
4. Add or update a failing focused test when practical, then implement the smallest change.
5. Run targeted tests, typecheck, and the relevant build or smoke test.
6. Review the diff for scope creep, security, ownership, provenance, and regressions.
7. Report evidence and remaining blockers. Do not claim completion from compilation alone.

## Gotchas

Adapted from obra/superpowers and shanraisshan/claude-code-best-practice.

- **No completion claim without fresh evidence.** If the check was not run in this turn, say
  "not verified" and name the command. Paste the real output into the PR.
- **Vertical slices, not layers.** Plan a feature as thin end-to-end slices (migration + route +
  UI + test) instead of "all schema first, then all API, then all UI"; each slice is demoable.
- **Review in a fresh context.** The writer is the worst reviewer of its own diff. For auth,
  billing, tenant or migration changes, have a separate agent review the diff without the
  implementation conversation (`horizon-consensus-review`).
- **Rewind instead of patching a failed attempt.** When an approach fails, return to the last
  good state and restart with what was learned; layered fixes on a wrong approach leave dead code.
- **A failing check on unmodified `main` is not yours.** Prove it by running the same check with
  your change stashed, then report it as pre-existing instead of fixing unrelated code.

Keep one writer per module. Do not create parallel edits to the same files. Do not commit,
push, deploy, change schema, or change production configuration unless the owner explicitly
requests that action. Do not create autonomous loops that can modify unrelated modules.
