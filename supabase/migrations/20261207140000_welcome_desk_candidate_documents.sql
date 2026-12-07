-- Wave 2 / WD-05: candidate-scoped document and evidence contract.
-- This table is separate from case-bound source_documents and uses a private bucket.

-- Composite FK target required by (candidate_id, organization_id) FK below.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'welcome_desk_hiring_candidates_id_org_unique'
      and conrelid = 'public.welcome_desk_hiring_candidates'::regclass
  ) then
    alter table public.welcome_desk_hiring_candidates
      add constraint welcome_desk_hiring_candidates_id_org_unique unique (id, organization_id);
  end if;
end;
$$;

create table if not exists public.welcome_desk_candidate_documents (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.welcome_desk_hiring_candidates(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  document_kind text not null check (document_kind in (
    'cv','identity','qualification','employment_evidence','paper_signature','other'
  )),
  mime text not null check (mime in ('application/pdf','image/jpeg','image/png')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  sha256 text not null check (sha256 ~ '^[a-fA-F0-9]{64}$'),
  storage_path text not null,
  processing_status text not null default 'pending_upload' check (processing_status in (
    'pending_upload','uploaded','ready','failed'
  )),
  safe_error_code text,
  source_provenance text not null check (char_length(source_provenance) between 1 and 200),
  extraction_version text,
  retention_until timestamptz,
  paper_signed boolean not null default false,
  human_verified_by uuid references auth.users(id) on delete set null,
  human_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint welcome_desk_candidate_documents_owner_candidate_org_fk
    foreign key (candidate_id, organization_id)
    references public.welcome_desk_hiring_candidates(id, organization_id)
);

create unique index if not exists welcome_desk_candidate_documents_storage_path_idx
  on public.welcome_desk_candidate_documents(storage_path);
create index if not exists welcome_desk_candidate_documents_candidate_idx
  on public.welcome_desk_candidate_documents(candidate_id, created_at desc);
create index if not exists welcome_desk_candidate_documents_org_idx
  on public.welcome_desk_candidate_documents(organization_id, processing_status);

create or replace function public.welcome_desk_candidate_documents_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists welcome_desk_candidate_documents_touch
  on public.welcome_desk_candidate_documents;
create trigger welcome_desk_candidate_documents_touch
  before update on public.welcome_desk_candidate_documents
  for each row execute function public.welcome_desk_candidate_documents_touch();

create or replace function private.welcome_desk_candidate_document_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  candidate record;
begin
  select c.owner_id, c.organization_id
  into candidate
  from public.welcome_desk_hiring_candidates c
  where c.id = new.candidate_id;
  if not found
     or candidate.organization_id is distinct from new.organization_id
     or new.owner_id is distinct from candidate.owner_id then
    raise exception 'Candidate document tenant or owner mismatch'
      using errcode = '23514';
  end if;
  -- Paper signature may exist before verification, but can never be ready/verified-inconsistent.
  if new.document_kind = 'paper_signature'
     and new.processing_status = 'ready'
     and (new.paper_signed = false or new.human_verified_by is null or new.human_verified_at is null) then
    raise exception 'Paper signature is not human verified'
      using errcode = '23514';
  end if;
  if new.document_kind = 'paper_signature'
     and (new.human_verified_by is not null or new.human_verified_at is not null)
     and (new.paper_signed = false or new.human_verified_by is null or new.human_verified_at is null) then
    raise exception 'Paper signature verification is incomplete'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_candidate_document_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_candidate_document_guard
  on public.welcome_desk_candidate_documents;
create trigger welcome_desk_candidate_document_guard
  before insert or update of candidate_id, organization_id, owner_id, document_kind,
  processing_status, paper_signed, human_verified_by, human_verified_at
  on public.welcome_desk_candidate_documents
  for each row execute function private.welcome_desk_candidate_document_guard();

alter table public.welcome_desk_candidate_documents enable row level security;
revoke all on public.welcome_desk_candidate_documents from anon, authenticated;
grant select, insert, update, delete on public.welcome_desk_candidate_documents to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public'
      and tablename='welcome_desk_candidate_documents'
      and policyname='welcome_desk_candidate_documents_org_read'
  ) then
    create policy welcome_desk_candidate_documents_org_read
      on public.welcome_desk_candidate_documents
      for select to authenticated
      using (private.has_org_role(organization_id, array['owner','admin']));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname='public'
      and tablename='welcome_desk_candidate_documents'
      and policyname='welcome_desk_candidate_documents_org_insert'
  ) then
    create policy welcome_desk_candidate_documents_org_insert
      on public.welcome_desk_candidate_documents
      for insert to authenticated
      with check (
        created_by = (select auth.uid())
        and owner_id = (select auth.uid())
        and private.has_org_role(organization_id, array['owner','admin'])
      );
  end if;
  if not exists (
    select 1 from pg_policies where schemaname='public'
      and tablename='welcome_desk_candidate_documents'
      and policyname='welcome_desk_candidate_documents_org_update'
  ) then
    create policy welcome_desk_candidate_documents_org_update
      on public.welcome_desk_candidate_documents
      for update to authenticated
      using (private.has_org_role(organization_id, array['owner','admin']))
      with check (private.has_org_role(organization_id, array['owner','admin']));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname='public'
      and tablename='welcome_desk_candidate_documents'
      and policyname='welcome_desk_candidate_documents_org_delete'
  ) then
    create policy welcome_desk_candidate_documents_org_delete
      on public.welcome_desk_candidate_documents
      for delete to authenticated
      using (private.has_org_role(organization_id, array['owner','admin']));
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'welcome-desk-candidate-documents',
  'welcome-desk-candidate-documents',
  false,
  10485760,
  array['application/pdf','image/jpeg','image/png']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf','image/jpeg','image/png'];

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='storage'
      and tablename='objects'
      and policyname='welcome_desk_candidate_document_insert'
  ) then
    create policy welcome_desk_candidate_document_insert
      on storage.objects for insert to authenticated
      with check (
        bucket_id = 'welcome-desk-candidate-documents'
        and exists (
          select 1
          from public.welcome_desk_hiring_candidates candidate
          where candidate.id::text = (storage.foldername(name))[2]
            and candidate.organization_id::text = (storage.foldername(name))[1]
            and private.has_org_role(candidate.organization_id, array['owner','admin'])
        )
      );
  end if;
  if not exists (
    select 1 from pg_policies where schemaname='storage'
      and tablename='objects'
      and policyname='welcome_desk_candidate_document_select'
  ) then
    create policy welcome_desk_candidate_document_select
      on storage.objects for select to authenticated
      using (
        bucket_id = 'welcome-desk-candidate-documents'
        and exists (
          select 1
          from public.welcome_desk_hiring_candidates candidate
          where candidate.id::text = (storage.foldername(name))[2]
            and candidate.organization_id::text = (storage.foldername(name))[1]
            and private.has_org_role(candidate.organization_id, array['owner','admin'])
        )
      );
  end if;
  if not exists (
    select 1 from pg_policies where schemaname='storage'
      and tablename='objects'
      and policyname='welcome_desk_candidate_document_delete'
  ) then
    create policy welcome_desk_candidate_document_delete
      on storage.objects for delete to authenticated
      using (
        bucket_id = 'welcome-desk-candidate-documents'
        and exists (
          select 1
          from public.welcome_desk_hiring_candidates candidate
          where candidate.id::text = (storage.foldername(name))[2]
            and candidate.organization_id::text = (storage.foldername(name))[1]
            and private.has_org_role(candidate.organization_id, array['owner','admin'])
        )
      );
  end if;
end;
$$;
