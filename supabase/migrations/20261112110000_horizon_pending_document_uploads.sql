-- HORIZON direct document uploads: server-issued pending upload records.
--
-- The direct transport (PR #213, flag NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS) lets
-- the browser upload to the private `source-documents` bucket with a signed
-- upload URL. This table is what makes that safe:
--   * finalize accepts ONLY a path that prepare issued for the same user, case
--     and document id, with the declared mime and size bound at issue time and
--     an expiry (signed upload URLs are valid for 2 hours);
--   * the sweeper finds expired, never-finalized uploads and removes their
--     objects, unless a `source_documents` row exists for that path.
--
-- Access model (least privilege, consistent with 20261112090000):
--   * writes only through the server (service_role); `authenticated` may read
--     its own rows, `anon` nothing;
--   * pending uploads are private to the uploader and are never shared with an
--     organization: they are transient transport state, not case content. Once
--     finalized, the resulting `source_documents` row inherits the case's
--     organization_id through the existing trigger.
--   * rows die with their case (FK cascade), like every case child.
--
-- Additive and idempotent. Rollback:
-- supabase/rollback/20261112110000_horizon_pending_document_uploads.rollback.sql

create table if not exists public.pending_document_uploads (
  id uuid primary key,
  owner_id uuid not null,
  case_id uuid not null,
  path text not null unique,
  declared_mime text not null
    check (declared_mime in ('application/pdf', 'image/jpeg', 'image/png')),
  declared_size_bytes bigint not null check (declared_size_bytes between 1 and 10485760),
  status text not null default 'pending'
    check (status in ('pending', 'finalizing', 'finalized', 'rejected', 'expired')),
  source_document_id uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  constraint pending_document_uploads_case_fk
    foreign key (case_id, owner_id) references public.cases(id, owner_id) on delete cascade,
  constraint pending_document_uploads_path_shape check (
    split_part(path, '/', 1) = owner_id::text
    and split_part(path, '/', 2) = case_id::text
    and left(split_part(path, '/', 3), 37) = id::text || '-'
    and split_part(path, '/', 4) = ''
  ),
  constraint pending_document_uploads_expiry check (expires_at > created_at)
);

create index if not exists pending_document_uploads_case_owner_idx
  on public.pending_document_uploads (case_id, owner_id);
create index if not exists pending_document_uploads_owner_idx
  on public.pending_document_uploads (owner_id);
create index if not exists pending_document_uploads_sweep_idx
  on public.pending_document_uploads (expires_at)
  where status in ('pending', 'finalizing');

alter table public.pending_document_uploads enable row level security;

revoke all on public.pending_document_uploads from public, anon, authenticated;
grant select on public.pending_document_uploads to authenticated;
grant all on public.pending_document_uploads to service_role;

drop policy if exists pending_document_uploads_read_own on public.pending_document_uploads;
create policy pending_document_uploads_read_own on public.pending_document_uploads
  for select to authenticated
  using ((select auth.uid()) = owner_id);
