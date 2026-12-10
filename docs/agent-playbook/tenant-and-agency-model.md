# Tenant and agency model (organizations, workers, staff)

Source files: `lib/welcome-desk/workspace-access.ts`, `lib/welcome-desk/access.ts`,
`lib/welcome-desk/server-access.ts`, `lib/welcome-desk/members.ts`.

## Who is who
| Access | From `organization_members.role` | Sees |
|---|---|---|
| `staff` | `owner`, `admin`, `member` | Welcome Desk `/welcome-desk/standort` (+ `?view=team` for owner/admin). |
| `worker` | `worker` | Worker view `/dashboard?view=agentur`: own tariff contracts, letters, "what to do". |
| `none` | no row, or rows could not be read | Only the personal dashboard. No "Agency" tab. |

`resolveAgencyAccess(memberships)` decides. Order: staff first, then worker, else none.

## Rules (do / don't)
- DO decide on the **server** with the caller's own session. The sidebar tab
  (`components/saas-shell/WorkspaceSwitcher.tsx`) is only a convenience.
- DO **fail closed**: when memberships cannot be read (`loadWelcomeDeskMemberships` returns
  `null`) the user gets `none`, an API answers 503/403. Never "allow because unknown".
- DON'T let a user create or join an organization on their own. Self-service creation is
  closed: `public.create_organization(text)` is granted to `service_role` only
  (`supabase/migrations/20261210230000_restrict_create_organization.sql`) and
  `POST /api/horizon/welcome-desk/organization` answers 403. **The operator creates
  organizations** and makes the first owner.
- DON'T use the service role for something a signed-in user triggers (team changes, letters).
- DO keep worker data private: the worker's letters and contracts live in their own household.
  Company staff get 403 on a worker's letter (`app/api/documents/explain/route.ts`).
- DO give the same generic 403 to every non-manager so nothing is learned about the roster or
  about which e-mails have accounts.
- Roles an owner/admin may assign from the team screen: `worker`, `member`, `admin`
  (`ASSIGNABLE_MEMBER_ROLES`). Never `owner`. The last owner cannot be removed.

## How workers get in
Owner/admin opens `/welcome-desk/standort?view=team` and adds the **e-mail of an existing
account**. The RPC `add_organization_member_by_email` (SECURITY DEFINER, re-checks
`private.has_org_role`) inserts the row. The person must already have registered.

## Tests every change here needs
- anonymous → 401; signed-in non-member → 403; worker → 403 on staff actions; owner/admin → OK;
  unreadable memberships → denied. Examples: `lib/welcome-desk/workspace-access.test.ts`,
  `app/api/horizon/workspace-access/route.test.ts`, `lib/welcome-desk/members.test.ts`.

## Lesson: agency tab for everyone (PR #294)
- **Symptom:** anyone could type a company name and enter the Welcome Desk.
- **Rule:** an agency workspace needs a membership row created by an authorized person.
