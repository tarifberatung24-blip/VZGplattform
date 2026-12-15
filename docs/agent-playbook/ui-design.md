# UI design: one Desk visual system

## Single visual system
- The EU-Workforce Welcome Desk manager UI defines the visual language. Its shared pieces
  live in **`components/ui/desk.tsx`**: `deskPage`, `deskRail`, `deskCard`, `deskMuted`,
  `DeskCard`, `DeskPageHeader`, `DeskActionCard`, `DeskStatusBadge`, `DeskSectionHeader`,
  `DeskEmpty`.
- The consumer dashboard (`components/dashboard/vzg-dashboard.tsx`) uses the same primitives
  since PR #292. Reuse them; do not invent a second card style, colour palette or layout.
- Plan and measurements of the redesign: `docs/redesign/B2C_DASHBOARD_PLAN.md`.

## Less text, big actions
- Test users said the dashboard was "very hard to use, too many confusing texts and
  functions". The target is **at least 80 % less text** on the main screen.
- Home screen pattern (PR #292): greeting + one question, four big action cards, one list of
  open cases, one "Mehr" link. Everything else moves to `/dashboard?view=mehr`
  (`components/dashboard/dashboard-more.tsx`).
- Copy rules from the plan: headings ≤ 4 words, card hints ≤ 1 short sentence.
- Show only what is actionable (for example only open cases) and use neutral wording for the
  next step.

## Lesson: a worker's "Agentur" view is not the staff Welcome Desk (owner, 2026-12-11)
- The "Agentur" tab is only for a worker who is linked to a company that uses the software.
  There the worker manages their tariff contracts in Germany, gets an overview ("Überblick")
  of received letters and emails, and learns how to react correctly to each letter.
- It must use the same Desk design as the dashboard, not the staff/manager Welcome Desk.

## Lesson: keep the light theme in a scoped token block (2026-12-12)
- The light theme tokens (`--bg-gradient`, `--glass`, `--glass-border`, `--accent`,
  `--accent-soft`, `--text`, `--text-muted`, `--radius`, `--shadow`) live in
  `app/globals.css` under **`.horizon-light`**, not `:root`.
- `:root` already declares `--accent`, `--radius`, `--shadow` and `--glass-border` for the
  public site. Re-declaring them at `:root` silently repaints every existing surface, so a
  new theme is always scoped to the element that opts in. A portal (the mobile `Sheet`)
  needs the same class because it renders outside the shell subtree.
- Read the variables from components (`glassSurface`, `bg-[var(--accent)]`,
  `text-[color:var(--text)]`); do not copy hex values into class names, or Part 2 changes
  the token and the copied literal stays behind.
- `next build` strips a `backdrop-filter` declared in raw CSS; use the Tailwind
  `backdrop-blur-*` utility for glass surfaces.
- No animation dependency: hover lift and colour fades are CSS transitions
  (`transition-transform duration-200`, `motion-reduce:transition-none`).

## Lesson: keep the light theme in a scoped token block (2026-12-12)
- The light theme tokens (`--bg-gradient`, `--glass`, `--glass-border`, `--accent`,
  `--accent-soft`, `--text`, `--text-muted`, `--radius`, `--shadow`) live in
  `app/globals.css` under **`.horizon-light`**, not `:root`.
- `:root` already declares `--accent`, `--radius`, `--shadow` and `--glass-border` for the
  public site. Re-declaring them at `:root` silently repaints every existing surface, so a
  new theme is always scoped to the element that opts in. A portal (the mobile `Sheet`)
  needs the same class because it renders outside the shell subtree.
- Read the variables from components (`glassSurface`, `bg-[var(--accent)]`,
  `text-[color:var(--text)]`); do not copy hex values into class names, or Part 2 changes
  the token and the copied literal stays behind.
- `next build` strips a `backdrop-filter` declared in raw CSS; use the Tailwind
  `backdrop-blur-*` utility for glass surfaces.
- No animation dependency: hover lift and colour fades are CSS transitions
  (`transition-transform duration-200`, `motion-reduce:transition-none`).

## Lesson: portal sheets and git diff discipline (2026-12-12)
- Mobile portal sheets (e.g. case modals, settings drawers) render outside the shell subtree
  and must carry the `.horizon-light` class to inherit light-theme tokens, otherwise they
  default to dark mode backgrounds.
- Never claim a change that is not in `git diff --stat` output. Always run `git status` and
  `git diff --stat` before reporting completed work, to avoid committing files that were
  previously pushed but not committed (as happened in Part 3 initial push).
- This prevents blocked CI, missing merge conflicts, and stale `@ts-ignore` proliferating
  across the codebase.

## Checklist
1. Are you using components from `components/ui/desk.tsx`?
2. Is the main screen limited to the few actions the user needs?
3. Is all text in `messages/de.json` and `messages/bg.json`, short, and in the right language?

## Lesson: new onboarding steps live inside the glass workspace (2026-12-15)
- Onboarding is part of the authenticated workspace: `isKintexWorkspacePath` includes `/onboarding`,
  so `WorkspaceShell` supplies the `.horizon-light` tokens and the glass shell just like the dashboard.
- New onboarding screens (language, service priorities) use `GlassCard`, `glassSurface`, `Badge` and
  `PillButton` from `components/ui/desk.tsx`; no `.paper`, hex colours or separate card style.
- Every service offered in onboarding comes from `lib/navigation/service-catalog.ts` and has a chat
  start in `lib/onboarding/first-task.ts`, so onboarding and chat cannot drift apart.
