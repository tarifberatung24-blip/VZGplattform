> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# Customer AI Assistant — Implementation Plan

## Repository findings

- **Stack:** Next.js 16.3.3 App Router, React 19, TypeScript 5.7, Tailwind CSS v4, next-intl, pnpm 10.34.9, Node 22.
- **Existing platform:** HORIZON by VZG with Bulgarian/German localized routes, Supabase Auth/RLS, personal and business workspaces, contracts/documents/cases, existing `/api/chat`, `/api/ai/search`, Case Assistant, AI disclosure UI, rate limiting, and provider configuration surfaces.
- **Existing AI:** Current chat is authenticated and household-scoped; AI search is authenticated and web-grounded. The new customer assistant must not weaken either flow or send private context to a model without scope checks.
- **Brand/navigation:** HORIZON visual tokens are in `app/globals.css` (blue/midnight palette, Inter + Geist pairing); public navigation is driven by `components/layout/global-header.tsx` and localized catch-all routing.
- **Hosting:** The supplied repository is public on GitHub and has a visible Render URL in the repository metadata. The supplied Vercel project `savchevpavlin-3025/vp-world` is linked to a different repository, `tarifconsult-lgtm/vp-world`; it is not safe to deploy this repository there without an explicit reconnection/hosting decision.

## V1 scope

Build an additive, public-facing HORIZON customer assistant integrated into the existing app. It will answer only from a versioned, source-linked approved-content registry covering company products, tariffs, coverage, pricing, FAQs, documents, and next steps. If the registry has no matching approved content, the assistant will say that the information is not available rather than infer it. Personal policy decisions, legal/medical/tax questions, and individual coverage or eligibility questions will produce a clear human-handoff response and link to the existing contact/authenticated case workflows.

## Implementation order

1. Add a small typed approved-content module with source metadata, locale-aware entries, retrieval helpers, and safety classification tests. No database or migration is needed for the first slice; empty/missing content must fail closed.
2. Add a server-only assistant route that validates bounded messages, applies IP/user rate limits, retrieves only approved content, uses the existing provider-agnostic AI boundary where available, and enforces the fail-closed/handoff policy in the prompt and response contract.
3. Add an accessible bilingual assistant UI using the existing HORIZON components/tokens, with citations, disclosure, suggested questions, loading/error states, and a visible human handoff action. Keep private document/case questions on the authenticated existing flows.
4. Add the smallest safe navigation entry point and localized copy without replacing existing search/chat behavior.
5. Add route/unit tests for approved-content grounding, missing-content refusal, sensitive-topic handoff, invalid input, rate limiting, and response shape; run lint, typecheck, tests, i18n verification, architecture checks, and production build.
6. Commit the implementation to `ai-assistant`, push it, and create a preview through the repository’s actual connected hosting path. Do not deploy to `vp-world` unless its Git connection is corrected and explicitly confirmed.

## Non-negotiable behavior

- Never invent tariff names, prices, coverage, exclusions, eligibility, deadlines, or policy decisions.
- Every factual answer must carry an approved-content source reference; otherwise return an explicit limitation.
- Personal, legal, medical, tax-related, or individual-policy questions must be handed to a human.
- No secrets, customer documents, or private case data are exposed to client code or logs.
- Existing HORIZON routes, chat/search flows, auth, styling, and data contracts remain intact.
