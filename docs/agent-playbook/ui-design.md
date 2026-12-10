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

## Checklist
1. Are you using components from `components/ui/desk.tsx`?
2. Is the main screen limited to the few actions the user needs?
3. Is all text in `messages/de.json` and `messages/bg.json`, short, and in the right language?
