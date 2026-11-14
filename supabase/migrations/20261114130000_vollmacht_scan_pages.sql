-- Vollmacht scan intake: additive, owner-scoped staging for the mobile document
-- scanner, so a customer does not lose scanned pages on reload or re-login.
--
-- The scanner works end to end WITHOUT this migration. Capture, perspective warp
-- and OCR run in the browser, and `POST /api/horizon/scan/extract` persists
-- nothing. This migration only adds a place to keep the source page images the
-- customer chose to keep, so a half-finished scan can be resumed. Code that
-- reads this table must treat a missing table (or a missing bucket) as "saved
-- pages not available" and fall back to the persist-nothing behaviour, so
-- merging the code before applying this migration is safe.
--
-- Privacy: only the page image, its rotation, its position, its byte size and
-- its SHA-256 are stored — no OCR text and no extracted field. Pages live under
-- the owner's storage prefix and are removed by the service-role retention
-- functions below (7 days), which the daily maintenance run calls.
--
-- Storage: the page images live in a DEDICATED private bucket
-- `vollmacht-scan-pages`. The shared `generated-documents` bucket is PDF-only —
-- its MIME allowlist and its policies admit `application/pdf` alone — so a JPG
-- or PNG page must not be written there.
--
-- Identity vs. order: a page is identified by a client-generated `page_key`
-- (uuid), not by its position. Reordering the pages therefore only rewrites the
-- cheap `position` column and never moves or renames a stored object, which is
-- what would otherwise collide on a per-position unique key.

-- 1. Dedicated private bucket for scanned page images (JPEG/PNG, 10 MB). Private:
--    no anonymous read, ever. Idempotent: an existing bucket is reasserted.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vollmacht-scan-pages', 'vollmacht-scan-pages', false, 10485760, array['image/jpeg','image/png'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Owner-scoped staging table. One row per kept page.
create table if not exists public.vollmacht_scan_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  page_key uuid not null,
  position integer not null check (position between 1 and 50),
  rotation smallint not null default 0 check (rotation between 0 and 3),
  storage_path text not null,
  content_type text not null check (content_type in ('image/jpeg','image/png')),
  byte_size integer not null check (byte_size > 0 and byte_size <= 10485760),
  page_sha256 text not null check (page_sha256 ~ '^[a-f0-9]{64}$'),
  attached_document_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, session_id, page_key),
  check (starts_with(storage_path, user_id::text || '/' || session_id::text || '/'))
);

-- The Vollmacht draft table exists in production; add the FK only when it is
-- present so this file also applies on the bare roles+auth harness.
do $$
begin
  if to_regclass('public.vollmacht_documents') is not null
     and not exists (select 1 from pg_constraint where conname = 'vollmacht_scan_pages_document_fk') then
    alter table public.vollmacht_scan_pages
      add constraint vollmacht_scan_pages_document_fk
      foreign key (attached_document_id) references public.vollmacht_documents(id) on delete set null;
  end if;
end;
$$;

create index if not exists vollmacht_scan_pages_owner_created_idx
  on public.vollmacht_scan_pages(user_id, created_at desc);
create index if not exists vollmacht_scan_pages_session_idx
  on public.vollmacht_scan_pages(session_id);
create index if not exists vollmacht_scan_pages_session_position_idx
  on public.vollmacht_scan_pages(session_id, position);

alter table public.vollmacht_scan_pages enable row level security;

revoke all on public.vollmacht_scan_pages from anon, authenticated;
grant select, insert, update, delete on public.vollmacht_scan_pages to authenticated;
grant all on public.vollmacht_scan_pages to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'vollmacht_scan_pages'
      and policyname = 'vollmacht_scan_pages_owner_all'
  ) then
    execute $policy$create policy vollmacht_scan_pages_owner_all on public.vollmacht_scan_pages
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id)$policy$;
  end if;
end;
$$;

-- 3. Storage policies on the dedicated bucket. A page is written under
--    `{user_id}/{session_id}/{page_key}.{jpg|png}`. Insert requires the row to
--    already exist, so an upload cannot create an orphan object and a customer
--    cannot write into another customer's prefix.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'vollmacht_scan_pages_owner_insert'
  ) then
    execute $policy$create policy vollmacht_scan_pages_owner_insert on storage.objects for insert to authenticated with check (
      bucket_id = 'vollmacht-scan-pages'
      and array_length(storage.foldername(name), 1) = 2
      and array_length(string_to_array(name, '/'), 1) = 3
      and (storage.foldername(name))[1] = (select auth.uid()::text)
      and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$'
      and exists (
        select 1 from public.vollmacht_scan_pages p
        where p.user_id = (select auth.uid())
          and p.session_id::text = (storage.foldername(name))[2]
          and p.storage_path = name
      )
    )$policy$;
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'vollmacht_scan_pages_owner_select'
  ) then
    execute $policy$create policy vollmacht_scan_pages_owner_select on storage.objects for select to authenticated using (
      bucket_id = 'vollmacht-scan-pages'
      and array_length(storage.foldername(name), 1) = 2
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )$policy$;
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'vollmacht_scan_pages_owner_delete'
  ) then
    execute $policy$create policy vollmacht_scan_pages_owner_delete on storage.objects for delete to authenticated using (
      bucket_id = 'vollmacht-scan-pages'
      and array_length(storage.foldername(name), 1) = 2
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )$policy$;
  end if;
end;
$$;

-- 4. Retention, in two steps so a transient Storage error can never leave an
--    orphan object behind.
--
--    The maintenance run first asks which rows are expired (read-only), then
--    deletes the storage objects, and only then deletes the rows whose objects
--    are gone. If the object delete fails, no row is deleted, so the next run
--    retries it — the object is never orphaned by a lost row.
create or replace function public.list_expired_vollmacht_scan_pages(retention_days integer default 7)
returns text[] language plpgsql stable set search_path = '' as $$
declare paths text[];
begin
  if current_user <> 'service_role' then raise exception 'retention_job_requires_service_role'; end if;
  select coalesce(array_agg(storage_path), '{}') into paths
    from (
      select storage_path from public.vollmacht_scan_pages
       where created_at < now() - make_interval(days => greatest(retention_days, 1))
       order by created_at
       limit 5000
    ) expired;
  return paths;
end;
$$;
revoke all on function public.list_expired_vollmacht_scan_pages(integer) from public, anon, authenticated;
grant execute on function public.list_expired_vollmacht_scan_pages(integer) to service_role;

create or replace function public.delete_vollmacht_scan_pages(paths text[])
returns integer language plpgsql set search_path = '' as $$
declare removed integer;
begin
  if current_user <> 'service_role' then raise exception 'retention_job_requires_service_role'; end if;
  if paths is null or array_length(paths, 1) is null then return 0; end if;
  delete from public.vollmacht_scan_pages where storage_path = any(paths);
  get diagnostics removed = row_count;
  return removed;
end;
$$;
revoke all on function public.delete_vollmacht_scan_pages(text[]) from public, anon, authenticated;
grant execute on function public.delete_vollmacht_scan_pages(text[]) to service_role;

-- Superseded by the two-step functions above: it deleted the rows first and
-- returned the paths, so a failed object delete left the object orphaned.
drop function if exists public.purge_vollmacht_scan_pages();

comment on table public.vollmacht_scan_pages is 'Owner-scoped source page images kept from the mobile document scanner, so a half-finished scan can be resumed. Stores only the image, its rotation, its position, its size and its hash — never OCR text or extracted fields. Rows older than 7 days are removed by the service-role retention run: it deletes the storage object first and the row only after the object is gone, so a transient Storage error cannot orphan a file.';
