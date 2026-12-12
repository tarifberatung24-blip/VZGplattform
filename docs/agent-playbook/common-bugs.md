# Common bugs found in reviews

### `Intl.DateTimeFormat` crash with `dateStyle` + `timeZoneName` (PR #289)
- **Symptom:** production `/de/admin` showed "This page couldn't load" after login.
- **Root cause:** `components/admin/overview-view.tsx` built `Intl.DateTimeFormat` with
  `dateStyle`/`timeStyle` together with `timeZoneName`. The spec forbids that combination, so
  it threw a `TypeError` during server render.
- **Rule:** never mix `dateStyle`/`timeStyle` with component options (`timeZoneName`, `year`,
  `hour`, …). Use explicit components and never let a formatter throw on bad input.
- **Example:** `lib/admin/format-timestamp.ts` (+ `lib/admin/format-timestamp.test.ts`) and the
  admin error boundary `app/[locale]/admin/error.tsx`.

### Removing an exported field breaks other importers (PR #291)
- **Symptom:** ChatGPT's legal-data change broke the production build.
- **Root cause:** `lib/legal-profile.ts` was rewritten and exported fields that older pages
  still imported were removed.
- **Rule:** before deleting or renaming an export, search all usages:
  `grep -rn "legalProfile\|from \"@/lib/legal-profile\"" app components lib`. Keep backward
  compatible fields or update every importer in the same PR. Always run `npm run build`.

### Placeholders and editor notes leaking into public text (PR #291)
- **Symptom:** public legal pages showed duplicated sections and implementation/editor
  wording.
- **Rule:** public text is for customers. Remove duplicate sections, internal identifiers,
  TODO/editor notes. Unknown values use one clearly marked placeholder and are listed in the
  PR as "remaining information", never invented.

### Invented or estimated numbers (PR #292)
- **Symptom:** the dashboard redesign plan contained an estimated text reduction
  ("~236 → ~31, −87 % (estimate)") next to measured ones.
- **Rule:** report only measured numbers and say how you measured them (for example: word
  count of the rendered component on `main` vs the branch, user data removed). If you did not
  measure, write "not measured". See `docs/redesign/B2C_DASHBOARD_PLAN.md`.

### Claiming checks that were not run (PR #291)
- **Symptom:** the PR description said TypeScript, ESLint, Vitest and build "were not run, as
  requested", and the build was in fact broken.
- **Rule:** run the checks before opening the PR. See [testing.md](testing.md).

### Date-only deadlines shift by one day (PR #294 review)
- **Symptom:** review feedback on the worker agency view: calendar deadlines had to be
  formatted in UTC.
- **Root cause:** a `date` column value such as `2026-12-31` is parsed by `new Date()` as
  midnight UTC; formatting it in a time zone west of UTC shows the previous day.
- **Rule:** format calendar dates (no time of day) with `timeZone: "UTC"`. Use
  `Europe/Berlin` only for real timestamps. Test with a value near midnight.
- **Example:** `components/agency/worker-agency-view.tsx` (`timeZone: "UTC"`),
  `lib/admin/format-timestamp.ts` (`Europe/Berlin` for timestamps).

### `"error" in result` does not narrow a union of object literals (PR #296)
- **Symptom:** `tsc` reported `NextResponse | undefined` for route handlers that returned
  `auth.error` after `if ("error" in auth)`.
- **Root cause:** TypeScript normalizes unions of object literals, adding `error?: undefined`
  to the success branch, so the `in` check matches both branches.
- **Rule:** return a discriminated result (`{ ok: false, response }` / `{ ok: true, ... }`) and
  narrow with `if (!auth.ok)`.
- **Example:** `authorize()` in `app/api/horizon/welcome-desk/members/route.ts`.

### Restyling = change JSX/classes only (PR #301)
- **Symptom:** PR #301 broke the team page because logic was accidentally deleted during restyling.
- **Root cause:** Changing UI wrappers (DeskCard → GlassCard, DeskStatusBadge → Badge) while also removing `useEffect`/`fetch`/`add()`/`remove()` handlers, changing component props, or deleting state.
- **Rule:** Restyling = change JSX/classes only. Never delete fetch/state/handlers or change component props. Always `git diff main -- <file>` before and after, and confirm only markup/classes changed.
- **Example:** `components/welcome-desk/team-panel.tsx` — all fetch/state/logic preserved from main, only `DeskCard` → `GlassCard`, `DeskStatusBadge` → `Badge`, `DeskEmpty` → `GlassCard` with text, added search + role filter pills as client-side filter over loaded members state.

## Mistakes seen in weaker agents' work (read before you push)
Each line is something that really happened in this repository. Check your branch against it.

| Mistake | Seen in | Do instead |
|---|---|---|
| Unresolved conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`) committed in `.github/workflows/e2e.yml` | Cline `test/e2e-mvp` (replaced by PR #293) | Run `rg -n "^(<<<<<<<|>>>>>>>)" .` before every push; resolve conflicts by hand and re-run the checks. |
| Hardcoded default test credentials in an e2e workflow | same branch | Credentials only from secrets: `E2E_USER_EMAIL`, `E2E_USER_PASSWORD` (`e2e/helpers.ts`, `.github/workflows/e2e.yml`). Never a default value. |
| Reports committed (`playwright-report/`, `test-results/`), `agents:*` scripts removed, lockfile changed | same branch | `git diff --stat origin/main` and delete every file that is not part of the task. |
| New nested route such as `/dashboard/mehr` answered 404 | PR #292 | Use a `?view=` view of an allowed page ([routing-and-proxy.md](routing-and-proxy.md)). |
| Removed exported fields (`legalForm`, `registerCourt`, `registerNumber`, ...) that other files import, so the build broke | PR #291, `lib/legal-profile.ts` | `grep -rn` every export before removing it; run `npm run build`, not only `typecheck` of one file. |
| `AGENTS.md` mixed "fast shipping, no PRs" with "never apply migrations": the agent did not know which rule wins | `AGENTS.md`, fixed together with the playbook update after PR #297 | One rule order: hard rules in [hard-rules.md](hard-rules.md) win over speed rules. See the precedence note at the top of `AGENTS.md`. |
| "Task complete" without any real test output | PR #293 | Paste the real output of all five checks. |
| `JSON.parse`/`request.json()` result used without checking it is an object | `app/api/documents/explain/route.ts` | See [ai-features-letter-explainer.md](ai-features-letter-explainer.md). |
| Showing the "Agency" tab or company creation to everybody | PR #294 | [tenant-and-agency-model.md](tenant-and-agency-model.md). |
| Restyling deleted the data loading, add and remove handlers and changed component props, so the Team page went empty; a second try deleted `ProfileForm` and the settings table | PR #301 (OpenCode) | Restyling changes JSX and classes only. Compare with `git diff origin/main -- <file>` and confirm that only markup changed. |
| On Windows the whole `messages/bg.json` was rewritten as mojibake (`Услуги` became `РЈСЃР»СѓРіРё`) with a BOM; `i18n:check` still passed because the keys existed | PR #301 (OpenCode, PowerShell) | Never rewrite JSON with PowerShell `Set-Content`/`Out-File`; edit with the editor or Node and save as UTF-8 without BOM. A diff of hundreds of lines for a few new keys means the encoding broke: `git diff --stat` must match the size of the change. |
| Reported "pushed" but the branch had no commits | PR #301 | `git add -A && git commit` before `git push`, then check `git log origin/main..origin/<branch> --oneline`. |
| Claimed a playbook file change that was not in the diff | PR #300 | Check `git diff --stat` before writing the report. |
| A direct-to-main "build fix" (commit 6230046) removed `type="submit"` from the Team Add button, so the invite form stopped submitting; it also hid the button on mobile, made the role filter overwrite the invite role, hardcoded broken text (`С odds:`) instead of i18n keys, and silenced errors with `as any` | 6230046, fixed in `fix/team-invite-submit` | Quick fixes must not drop behavior to silence type errors. Make the component accept the prop (for example `type` on `PillButton`), keep `type="submit"` on form buttons, and run the form once in the browser after a build fix. |
| Copilot cloud env had Node v26 and no pnpm, so typecheck, lint, test and build never ran, yet the PR was opened with "unverified" checks | PR #304 | Before trusting an agent PR, rerun `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` on Node 22 (`engines` is `>=22.13 <23`). Tell Copilot/Codex to `corepack enable` and use Node 22 first; if pnpm is missing, stop and report it instead of opening the PR. |
