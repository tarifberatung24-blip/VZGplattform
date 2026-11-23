---
description: Run the local gates and print the short Bulgarian report
---
Run the gates from `AGENTS.md` and stop at the first failure only to report it, not to fix unrelated code:

1. `git status --short` and `git diff --check`
2. `pnpm exec tsc --noEmit`
3. `pnpm lint`
4. `pnpm test`
5. `pnpm i18n:verify` when copy, `messages/*.json`, or other user-facing text changed

Then write a few lines in Bulgarian: what changed, which checks ran and their exact numbers, what was not run or is blocked, and the next step. That short report is the only required format. $ARGUMENTS
