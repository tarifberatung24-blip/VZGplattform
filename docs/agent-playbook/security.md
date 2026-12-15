# Security: authorization and tenant isolation

## Rules
- **Authorize on the server** (route handler, server component, Supabase RLS). Hiding a tab
  or button in the UI is not authorization; a user can call the API directly.
- **Fail closed.** If membership or role cannot be loaded, deny access. Never fall back to
  "allow" or to creating a new organization.
- Membership in an organization (`public.organization_members`, roles `owner`, `admin`,
  `member`, `worker` — see `lib/welcome-desk/access.ts`) is granted **only** by the
  organization's owner/admin or the platform operator. A user must never be able to make
  themselves a member or owner.
- Reuse the existing organization and `public.cases` model. Do not build parallel user,
  tenant or case systems.

## AI and external-action boundary

- AI may read only the authenticated user's authorized case/documents and the minimum facts needed for the task. Extracted facts are proposals until verified; explanations and drafts are not legal decisions, offers, or contracts.
- Public browsing must remain read-only and limited to public sources. Never sign in to a customer's, partner's, or institution's account, use another person's credentials/session, submit forms, accept contracts, place orders, or bypass CAPTCHA/access controls.
- A draft or prepared external handoff requires a recorded human review and the user's explicit approval of the exact content/data version. Where the workflow uses a content hash, any change invalidates the earlier approval and requires a new one.
- External execution is performed only by an authorized human or an explicitly approved integration with the necessary recipient, purpose, data scope, authorization, and result recorded. Consent to process a document is not consent to transmit it to a third party.
- Audit trails store only minimum necessary metadata (case/document/fact references, policy/action, decision, actor, model/tool identifier, and timestamp). Never store raw passwords, PIN/TAN, complete documents, or hidden prompts in audit metadata.
- User-facing legal, tariff, insurance, and institutional claims must come from a current, source-linked register with scope, exceptions, and review date; stale or unverified claims are not presented as current facts.

## Lesson: self-service organization creation = tenant escalation (PR #294)
- **Symptom:** in the dashboard, a user could choose "Agentur", type any company name and
  land in the EU-Workforce Welcome Desk as if they belonged to that company.
- **Root cause:** `POST /api/horizon/welcome-desk/organization`
  (`app/api/horizon/welcome-desk/organization/route.ts`) called the RPC
  `public.create_organization(text)` with the caller's session; the database made the caller
  the owner of a new organization. Any signed-in user could become an organization owner.
- **Fix (PR #294, merged):** the self-service company panel was removed, the API route
  `app/api/horizon/welcome-desk/organization/route.ts` now answers 403
  (`ORGANIZATION_SELF_SERVICE_DISABLED`), the agency tab and worker view
  (`/dashboard?view=agentur`) appear only with a real membership
  (`resolveAgencyAccess` in `lib/welcome-desk/workspace-access.ts`), and the migration file
  `supabase/migrations/20261210230000_restrict_create_organization.sql` revokes `execute` on
  `create_organization` from `authenticated`, `anon` and `public` (owner applies it via the
  migration workflow).
- **Rule:** never offer "create your company/organization" to arbitrary users. Access to an
  agency/company workspace requires a membership row that someone authorized created.

## Lesson: team management needs the caller's session plus an in-database role check (PR #296)
- **Symptom:** after PR #294 nobody could add workers, so the "Agentur" tab could never appear;
  the obvious shortcut (service-role client + `auth.admin` e-mail lookup) would bypass RLS.
- **Root cause:** e-mails live in `auth.users`, which `authenticated` cannot read, and
  `public.profiles` is own-row only, so an e-mail lookup needs a `SECURITY DEFINER` function.
- **Rule:** never use the service role for user-initiated membership changes. Call the API with
  the caller's own session, check owner/admin on the server *and* again inside any
  `SECURITY DEFINER` function (`private.has_org_role`), return the same generic 403 to everyone
  else, and keep removal on plain RLS + the last-owner trigger. If the function is not deployed
  yet, map `PGRST202`/`42883` to a clear 503 instead of crashing.
- **Example:** `app/api/horizon/welcome-desk/members/route.ts`, `lib/welcome-desk/members.ts`,
  `supabase/migrations/20261211000000_organization_member_management.sql`.

Full model of roles and access: [tenant-and-agency-model.md](tenant-and-agency-model.md).

## Checklist for auth-related changes
1. Where is the decision made? It must be server-side.
2. Can the user reach the data by calling the API or RPC directly?
3. Is there a test for the *denied* case (non-member, wrong role, anonymous)?

## Pattern: AI on a user's own letter (letter explainer)
- Read the document with the caller's session **and** `household_id = ensureHousehold()`; no
  match → 403. Company staff are not in the worker's household, so they get 403 too.
- Store AI results in `document_analysis_results` (RLS own-row) with a `kind` field instead of a
  new table; filter with `.eq("result->>kind", …)`.
- Never log letter text: log `{ source, code }` only. Rate limit per user before calling the AI
  (`checkRateLimitDurable`), and return the stored result without a new AI call.
- Example: `app/api/documents/explain/route.ts`, `lib/letters/`. All ten rules: [ai-features-letter-explainer.md](ai-features-letter-explainer.md).

### Guard the model output, not only the prompt (PR #317)
- **Symptom:** found in review, no incident: `translateSiteMessage` showed the worker whatever the
  model returned. A message that steers the model could add a link, e-mail, phone number or IBAN
  to the translation, and the worker reads only the translation.
- **Root cause:** `lib/welcome-desk/translation.ts` relied on the system prompt ("treat as data").
  A prompt is an instruction, not a control.
- **Rule:** every LLM output shown to a user passes a deterministic check before display; when it
  fails, show the original or the deterministic fallback. Contact details and long numbers may be
  carried over from the input, never introduced.
- **Example:** `lib/welcome-desk/translation-guard.ts` and its tests.
