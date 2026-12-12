---
name: horizon-pilot-activation
description: Design or change Welcome Desk pilot onboarding so an employer reaches first value fast and converts to paid. Use for pilot flows, first-run screens, empty states, invite and checklist nudges, stalled-pilot handling, or activation and conversion metrics. Adapted from the onboarding-cro skill in davila7/claude-code-templates.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use when a change affects how a staffing firm starts, uses or leaves the Welcome Desk pilot.
The pilot sells itself only if the employer sees one worker fully onboarded before the pilot ends.

## When not to use

- Pricing or plan limits (`lib/commercial/plans.ts`, `entitlements.ts`): those are commercial
  decisions for the owner, not activation work.
- Worker-facing legal copy (NachwG / SchwarzArbG notices): it is fixed text, not a growth surface.

## Define activation first

Write the activation event as one observable fact before building anything, for example
"first invited worker has a completed checklist". Every screen in the change must move the
employer one step closer to it. Measure the time from organization creation to that event.

## Rules

1. One primary action per screen. An empty Desk shows the next step (`DeskEmpty` with an
   action), never a blank table.
2. Reuse the existing signals: `buildNextActions` (`lib/welcome-desk/next-actions.ts`) for what to
   do next, `computeChecklistReminders` (`lib/welcome-desk/checklist-reminders.ts`) for nudges.
   Do not build a second reminder or task system.
3. A stalled pilot (no invite sent, or an invite never opened) gets one clear prompt with the
   blocking step. Do not stack banners.
4. Count, do not track people. Activation metrics are aggregate counters per organization fed
   into `lib/commercial/analytics.ts`. No worker names, messages or documents in metrics, no
   third-party analytics script on Desk or worker pages without a DPA.
5. The worker side is part of activation: invite link → language → checklist must work on a
   phone at 375px in bg and ro without German on the page.

## Gotchas

- `analytics.ts` returns `null` with a reason when a figure cannot be computed. Show "not
  measured", never a fake 0 %.
- Invites expire (`INVITE_TTL_MS` in `lib/welcome-desk/pilot.ts`). An expired invite is a top
  cause of stalled pilots: surface it with a resend action, not as an error.
- de and bg copy change together in `messages/*.json`; check `pnpm i18n:check`.
