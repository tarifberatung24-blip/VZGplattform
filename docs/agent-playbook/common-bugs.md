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
