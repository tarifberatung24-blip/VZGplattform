# Direct document uploads (HORIZON case intake)

Browser → Supabase Storage uploads for the `source-documents` bucket, so file
bytes skip the Next.js server. Feature-flagged; the legacy multipart route
`POST /api/horizon/cases/[id]/documents` stays the default and the fallback.

## Flow

1. `POST /api/horizon/cases/[id]/documents/upload-url` (JSON: `fileName`, `mime`, `sizeBytes`)
   - signed-in user, per-user rate limit (`PREPARE_RATE_LIMIT`: 20 / 10 min, in-memory per instance),
     case ownership (`getMine`), declared metadata validation;
   - inserts a `pending_document_uploads` record (owner, case, document id, path,
     declared mime + size, `expires_at` = now + 2 h) and returns a signed upload
     URL for exactly that path (`upsert: false`).
2. Browser `uploadToSignedUrl(path, token, file)`.
3. `POST /api/horizon/cases/[id]/documents/finalize` (JSON: `path`, `kind`)
   - only a path with a live pending record for this user + case is accepted;
   - an object that already has a `source_documents` row is never deleted, and
     a repeated finalize returns ok;
   - the stored object is streamed: size must equal the declared size, magic
     bytes must match the declared mime; then `source_documents` row + audit
     `document_intake_added` (`transport: "direct"`);
   - refused objects are removed (only when no row exists) and audited
     (`document_intake_rejected`); failed removals are logged + audited
     (`document_storage_cleanup_failed`) and left to the sweeper; a rolled-back
     row gets a compensating `document_detached` audit.

## Enabling — order matters

The required migration file is
`supabase/migrations/20261112110000_horizon_pending_document_uploads.sql`.
Its presence in Git does **not** prove that it is applied in the production database.

1. Before enabling the flag, verify the version in the production
   `supabase_migrations.schema_migrations` ledger using a read-only check.
2. If the migration is still pending, obtain the owner's explicit production-apply
   authorization and take the required backup **outside** the workflow. Then run the
   HORIZON Apply Migration workflow first with `apply=false` and, only after the
   disposable-PostgreSQL validation passes and the owner has authorized the apply,
   with `apply=true` for the first pending migration. The workflow itself has no
   backup step or automatic approval gate.
3. Set `NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS=1` as a build-time public variable for
   the Fly image (for example in the `fly.toml` build args), then run the manual
   `fly-deploy` workflow for the intended `main` revision.

If the flag is on but the table is missing, the server answers
`DIRECT_UPLOAD_NOT_READY` and the client falls back to the legacy route. Keep the
fallback until the production ledger and schema are verified.

Rollback: unset the flag + redeploy. The table can stay; see
`supabase/rollback/20261112110000_horizon_pending_document_uploads.rollback.sql`.

## Sweeper (abandoned uploads)

`POST /api/horizon/maintenance/pending-uploads/sweep`, header
`x-horizon-cron-secret: $NOTIFICATIONS_CRON_SECRET` (same secret as the existing
GitHub Actions crons; 503 when unset, 401 when wrong). Per run (max 200 records):

- expired `pending` records, and expired `finalizing` records whose claim
  (`updated_at`) is older than 10 minutes (an in-flight finalize owns it until
  then): if a `source_documents` row exists
  for the path, the record is repaired to `finalized` and the object kept;
  otherwise the record is first claimed as `expired` (conditioned on the state
  that was read, so a concurrent finalize claim wins) and only then the object
  is removed; a failed removal hands the record back for the next run;
- terminal records older than 30 days are deleted (data minimisation).

The response contains counts only. The existing daily `.github/workflows/notifications.yml` workflow runs this sweep after `/api/notifications/run` using the production-ops base URL and cron secret. It can also be run manually when operationally necessary:

```bash
curl --fail-with-body -sS --retry 3 --retry-delay 20 --retry-all-errors --max-time 180 \
  -X POST "$HORIZON_BASE_URL/api/horizon/maintenance/pending-uploads/sweep" \
  -H "x-horizon-cron-secret: $NOTIFICATIONS_CRON_SECRET"
```

The existing `notifications.yml` step is the scheduled automation. Keep it in the same production-ops environment and do not create a separate hosting-provider cron service; production runs on Fly and this maintenance call belongs in the existing GitHub Actions operations boundary.
