---
name: horizon-security-review
description: Review HORIZON changes for auth, tenant isolation, secrets, unsafe logging, and approval bypasses. Use before merging changes that touch auth, APIs, documents, cases, storage, integrations, or user actions.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.1.0"
---

Use before merging changes that touch auth, APIs, documents, cases, storage, integrations, or user actions.

## When not to use

- Functional or visual review with no auth, data, or approval surface.

Check authentication and authorization independently, owner scoping, server-side validation, RLS assumptions, secret handling, redirect safety, and auditability.
Reject client-only authorization and any path that executes a consequential action without user approval.
Use synthetic test identities and fixtures. Never expose environment values, service-role credentials, tokens, private URLs, or customer content.

## Gotchas

- **The profiles RLS incident (2026-11-10) is the reference failure.** A policy on `public.profiles` that
  self-selected `role` caused `42P17` on every authenticated read; the "fix" disabled RLS on `profiles`,
  which left all six policies inert so any signed-in user could read and write every row. Restored by
  `20261111000000_restore_profiles_owner_rls.sql`. **Never disable RLS to unblock a query.**
- A policy that reads its own table during evaluation recurses. Express ownership against
  `auth.uid()`, not a self-select.
- Service-role reads must leave an `admin.view_*` audit row; admin routes gate with `getAdmin()` and
  return **404, never 403** (a 403 confirms the route exists). Non-admin gets 200 + empty body — the root
  layout streams, so the status is committed to 200 before a page-level `notFound()` runs.
- `/ai-control-center` manages provider credentials and is in `protectedPrefixes`; it must never be public.
- Never use a client-provided owner ID as authorization — resolve the owner from the authenticated session.
- **Two layers, both required** (from saas-multi-tenant, davila7/claude-code-templates): a query
  filtered by organization in application code is a convenience; RLS is the enforcement. A raw or
  service-role query must carry its own owner/organization filter, because RLS does not apply to it.
- New tenant-scoped tables exposed in a URL or API use UUID keys. Sequential ids let a caller walk
  other organizations' rows by counting; keep identity columns for internal-only tables.
- A cross-organization aggregate (metrics, exports, analytics) is an admin surface: gate it with
  `getAdmin()`, never with an organization membership, and add a test that a staff member of one
  organization gets nothing from it.
