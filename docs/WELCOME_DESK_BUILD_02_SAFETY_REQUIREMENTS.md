# Welcome Desk BUILD-02: Safety requirements

## Current audit finding

The Welcome Desk has no Safety-specific route, API, table, or component. REPAIR-01
does not implement a Safety module. This document defines the minimum contract
for BUILD-02; it does not authorize production schema changes or worker access.

## Tenant and data model

- Reuse `public.organizations`, `public.organization_members`, and the
  organization on the canonical Welcome Desk case. Do not create another tenant
  model.
- Add `public.welcome_desk_safety_reports`, keyed by UUID, with non-null
  `organization_id`, optional `case_id`, `reported_by`, `category`, `severity`,
  `status`, `occurred_at`, a minimized `description`, and timestamps.
- Derive and validate `organization_id` from the linked case where `case_id` is
  present. Reject a case from another organization. A report without a case
  still requires an explicitly selected organization; never infer one from a
  site/company name.
- Add `public.welcome_desk_safety_report_events` as append-only history for
  create, assignment, status changes, and closure. Store actor, organization,
  report reference, action, timestamp, and minimized metadata; never copy report
  descriptions or health details into audit metadata.
- Define retention and account-deletion behavior before migration approval.
  User deletion must cascade or pseudonymize actor references without deleting
  the report history. Organization deletion must not silently orphan reports.
- Avoid health or other Article 9 data unless BUILD-02 establishes and records
  an appropriate legal basis and purpose limitation. Do not request identity
  documents or medical evidence by default.

## Authorization contract

| Existing organization role | BUILD-02 permission |
| --- | --- |
| `owner` / Company Owner | Create, list, read, assign, update status, close reports in the organization |
| `admin` / HR Manager | Same as owner, except organization administration |
| `member` / HR Operator | Create reports and read reports they reported; no organization-wide listing or assignment |
| `worker` | No authenticated Safety API access in BUILD-02 |

Every read and write must be organization-scoped in both the API and RLS.
Member access must additionally be constrained by `reported_by = auth.uid()`.
Cross-organization access must return no record. Do not rely on UI hiding.

## API contract

- `POST /api/horizon/welcome-desk/safety/reports`: authenticated agency user;
  validate role, required organization/case relation, input limits, and rate
  limits; create a report and append its creation event atomically.
- `GET /api/horizon/welcome-desk/safety/reports`: owner/admin see the
  organization queue; member sees only reports they filed.
- `GET /api/horizon/welcome-desk/safety/reports/:id`: apply the same role and
  organization checks as the list.
- `PATCH /api/horizon/welcome-desk/safety/reports/:id`: owner/admin only;
  validate allowed status transitions and append an immutable event.
- Do not add worker invite, upload, document, or message access as part of this
  build. Any future worker reporting channel requires a separate access and
  consent decision.
- Do not expose service-role credentials. If privileged storage work is later
  required, keep it server-only and authorize the case and organization first.

## Required verification

- SQL RLS tests for two organizations, all four roles, authored-report limits,
  invalid role transitions, and cross-organization denial.
- API tests for unauthorized callers, membership changes, malformed input,
  event creation, and preservation of existing report history.
- Migration dry-run and repeat-apply test on a throwaway database.
- Review retention, consent/legal-basis language, and any document handling
  before requesting production migration approval.
