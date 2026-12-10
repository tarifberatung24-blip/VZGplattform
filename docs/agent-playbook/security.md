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

## Lesson: self-service organization creation = tenant escalation (found 2026-12-11)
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

## Checklist for auth-related changes
1. Where is the decision made? It must be server-side.
2. Can the user reach the data by calling the API or RPC directly?
3. Is there a test for the *denied* case (non-member, wrong role, anonymous)?
