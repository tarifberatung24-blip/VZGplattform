# HORIZON Vollmacht data map

**Status:** rollout/implementation reference. The migration files
`20261114090000_vollmacht_center.sql` and
`20261114100000_profiles_onboarding_email_step.sql` are present in the repository.
This document does not read the live production migration ledger, so it cannot assert whether
they are currently applied. Verify `supabase_migrations.schema_migrations` read-only before
using this map as a production-state report. No production schema or data changes are made by
this document.

## Existing canonical records

- `auth.users` remains the user identity source; no new user or profile table is introduced.
- `public.profiles.onboarding_step` persists the existing onboarding state. The separate additive
  migration extends the existing check constraint with `email` and retains `language`, `profile`,
  `tour`, `finish`, and `completed`; it does not rewrite profile rows.
- `public.cases` is the canonical HORIZON case spine. A Vollmacht is created only after the signed-in
  user creates a `document_request` case through `CaseEngineRepository`.
- `public.providers` is the existing provider catalog. `vollmacht_documents.provider_id` points only
  to `providers.id`; it is not `provider_integrations.id`. Manual provider entries keep this foreign
  key `NULL` while retaining the entered provider name and contact provenance.

## Prepared Vollmacht entities

- `vollmacht_templates`: immutable, versioned German/Bulgarian legal wording, approved scope,
  reviewer, approval time, expiration and replacement link. Only the server-side approval routine
  can approve a draft. The seed remains explicitly unreviewed and cannot be signed.
- `vollmacht_documents`: one signed-in owner, one case, and optional catalog provider. Its composite
  foreign key `(case_id, user_id) -> cases(id, owner_id)` makes cross-owner case binding impossible.
  The record stores provider details, representative/customer snapshots, exact consent text/version,
  signing evidence, PDF hashes, and sending outcome. Signed document content and evidence are
  immutable except the narrowly permitted 90-day privacy purge and send/revocation state changes.
- `vollmacht_events`: owner- and document-scoped lifecycle/audit events; cascades with the document
  and user.
- `vollmacht_provider_contacts`: user-scoped contact values with official HTTPS source, timestamp,
  type and a confidence state limited to `unverified` or `user_confirmed`.
- `vollmacht_campaign_events`: minimal funnel attribution, with no email, IP, user agent or document
  contents. It is deleted after 90 days; document-linked events and user-linked events cascade on
  their respective parent deletion.

## Private PDF storage

Use the existing private `generated-documents` bucket; the Vollmacht migration does not create a
bucket. All new objects use exactly four folder segments and one filename:

- Draft: `{user_id}/{case_id}/vollmacht/{vollmacht_id}/draft.pdf`
- Signed: `{user_id}/{case_id}/vollmacht/{vollmacht_id}/signed.pdf`

The authenticated upload policy checks the bucket, exact folder depth and `vollmacht` segment, the
owner of the case, and the matching owner/case/document row. The existing generated-document read
policy already checks both the first (user) and second (case) path segments against the owner-scoped
case table. Cleanup and replacement of the draft use the server service client; authenticated users
have no direct storage-delete policy from this migration.

Per-document deletion removes the stored object through the server endpoint before deleting the
row. The existing application has no account-deletion orchestration for generated files; account
removal cascades database rows, but a future account-deletion flow must also remove objects under
that user's generated-document paths.

## Flow and ownership boundary

1. Authenticate the user and validate an approved, unexpired template and any selected provider ID.
2. Create the user's case with the existing case engine.
3. Insert the draft row with that `case_id`, optional `provider_id`, immutable snapshots and exact
   draft path, then upload the draft PDF.
4. On explicit review and signature, use the server timestamp and trusted request IP; GPS remains
   separately consented and optional. Upload `signed.pdf`, record the exact locale consent and hash,
   then remove `draft.pdf`.
5. Recipient confirmation and send approval remain explicit; send outcomes are recorded truthfully.

The SQL ownership tests run against disposable databases only. Do not infer production rollout from those tests or from migration-file presence; verify the live ledger and the current application path separately.
