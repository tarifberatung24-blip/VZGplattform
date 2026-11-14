-- Vollmacht scan intake: additive, owner-scoped staging for the mobile document
-- scanner.
--
-- The scanner works end to end WITHOUT this table. Capture, perspective warp and
-- OCR run in the browser, and `POST /api/horizon/scan/extract` persists nothing.
-- This migration only adds a place to keep the source page images the customer
-- chose to keep, so a scanned document can be attached to the Vollmacht it
-- produced. Code that reads this table must treat a missing table as "scan
-- attachment not available" and fall back to the persist-nothing behaviour, so
-- merging the code before applying this migration is safe.
--
-- Privacy: only the page image, its byte size and its SHA-256 are stored — no OCR
-- text and no extracted field. Pages live under the owner's storage prefix and
-- are removed by the service-role retention function below (7 days), which the
-- daily maintenance run calls alongside the existing vollmacht purge.

create table if not exists public.vollmacht_scan_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  page_no integer not null check (page_no between 1 and 50),
  storage_path text not null,
  content_type text not null check (content_type in ('image/jpeg','image/png')),
  byte_size integer not null check (byte_size > 0 and byte_size <= 10485760),
  page_sha256 text not null check (page_sha256 ~ '^[a-f0-9]{64}$'),
  attached_document_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, session_id, page_no),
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

-- Storage: a scanned page is written under `{user_id}/{session_id}/{page_no}.jpg`.
-- The row must already exist, so an upload cannot create an orphan object and a
-- customer cannot write into another customer's prefix.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'vollmacht_scan_pages_owner_insert'
  ) then
    execute $policy$create policy vollmacht_scan_pages_owner_insert on storage.objects for insert to authenticated with check (
      bucket_id = 'generated-documents'
      and array_length(storage.foldername(name), 1) = 2
      and array_length(string_to_array(name, '/'), 1) = 3
      and (storage.foldername(name))[1] = (select auth.uid()::text)
      and split_part(name, '/', 3) ~ '^[1-9][0-9]?\.(jpg|png)$'
      and exists (
        select 1 from public.vollmacht_scan_pages p
        where p.user_id = (select auth.uid())
          and p.session_id::text = (storage.foldername(name))[2]
          and p.storage_path = name
      )
    )$policy$;
  end if;
end;
$$;

-- Returns the storage paths it removed so the caller can delete the objects too.
-- A row whose object is not deleted would leave a customer image behind, which is
-- why the paths are returned rather than only a count.
create or replace function public.purge_vollmacht_scan_pages()
returns text[] language plpgsql set search_path = '' as $$
declare removed_paths text[];
begin
  if current_user <> 'service_role' then raise exception 'retention_job_requires_service_role'; end if;
  with removed as (
    delete from public.vollmacht_scan_pages
     where created_at < now() - interval '7 days'
    returning storage_path
  )
  select coalesce(array_agg(storage_path), '{}') into removed_paths from removed;
  return removed_paths;
end;
$$;
revoke all on function public.purge_vollmacht_scan_pages() from public, anon, authenticated;
grant execute on function public.purge_vollmacht_scan_pages() to service_role;

comment on table public.vollmacht_scan_pages is 'Owner-scoped source page images kept from the mobile document scanner. Stores only the image, its size and its hash — never OCR text or extracted fields. Rows are removed after 7 days by the service-role retention function, which returns their storage paths so the maintenance run deletes the objects as well.';
