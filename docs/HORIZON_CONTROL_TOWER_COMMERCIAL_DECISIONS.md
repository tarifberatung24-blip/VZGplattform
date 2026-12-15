# HORIZON CONTROL TOWER & COMMERCIAL PLATFORM — owner decisions

Status: this is a decision register, not a deployment or approval workflow. Verify each statement against the current commercial code and obtain the owner's current decision before implementing any item.

This document lists what was deliberately left undone, and why. Nothing here is a placeholder that can be switched on by a later code change alone: each item needs a decision, a credential or a migration.

## 1. Prices (owner decision)

`lib/commercial/plans.ts` describes what each tier includes and carries **no price**. Every tier is marked `priceStatus: "owner_decision_required"` and the checkout shows "Цена при запитване / Preis auf Anfrage".

To go live with prices, the owner must supply, per tier and per period (monthly/annual):

- the amount and the currency,
- the tax treatment (net/gross, VAT rate),
- whether annual is a discount and by how much.

No amount will be invented in code. The catalog type has no price field, so a number cannot be added by accident — a new field is a deliberate change.

## 2. Payment provider (owner decision + credentials)

There is **no payment integration** in the repository, and none was added. The subscription model in `lib/commercial/subscription.ts` can only reach `active` with a `paymentProviderRef`, which only a real provider webhook can supply — so no code path can fake a paid subscription.

To take payments the owner must choose a provider (e.g. Stripe, Paddle, Mollie) and approve:

- the provider and the merchant account,
- the environment variables it needs (secret key, webhook secret),
- the webhook endpoint that sets `paymentProviderRef` after a verified event.

Until then the checkout is a request-for-contact, not a purchase.

## 3. Database schema (owner approval required)

The commercial model is pure code and writes nothing. To persist it, migrations would be needed for:

- `workspaces` (id, kind, name, owner_id, locale) and `workspace_members` (workspace_id, user_id, role),
- `subscriptions` (owner_id, tier, period, status, payment_provider_ref, current_period_end),
- usage counters for the metered entitlements (`active_cases`, `agent_runs_per_month`, `documents_per_month`, …),
- RLS policies: a member sees only their workspaces; only the owner reads and writes billing.

Schema and RLS changes always need an explicit approval of their own. `business_profiles` is currently **one per owner**, so "several businesses" needs either a workspace column on that table or a new relation — a migration decision, not a code one.

## 4. Operational cost measurement (owner decision)

`lib/commercial/analytics.ts` reports cost per active user in cents, and returns `null` with the reason `COST_NOT_MEASURED` when the cost is unknown — never `0`. To show a real figure the owner must decide what counts as operational cost (model tokens, storage, e-mail, connector fees) and where it is measured.

## 5. Staging verification (must be checked live)

This document contains no current staging-environment read-back. Verify the available non-production Supabase project and authorized access before claiming a staging verification result; do not rely on retired local-agent memory files.

## What is built

- `lib/commercial/plans.ts` — tiers, entitlements, features; no price.
- `lib/commercial/entitlements.ts` — usage vs. limits, upgrade suggestion; fails closed.
- `lib/commercial/subscription.ts` — lifecycle; `active` only with a provider reference.
- `lib/commercial/analytics.ts` — figures that refuse to invent a number.
- `lib/commercial/workspace.ts` — one personal scope per account, multi-business, fail-closed access.
- `lib/commercial/pricing-copy.ts` — BG/DE pricing copy with no invented amount.
- `lib/control-tower/*` — the unified view model and its BG/DE copy.
- `app/[locale]/control-tower/page.tsx` + `components/control-tower/control-tower.tsx` — the page, reading existing surfaces only.

All of the above is deterministic, has no external side effect, and is covered by tests. It is safe to ship before the decisions above are made: the tower shows real data, and the commercial layer shows a plan that is explicitly "on request".
