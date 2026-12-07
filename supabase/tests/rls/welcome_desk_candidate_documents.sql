-- Run against a disposable migrated Supabase database after
-- 20261207140000_welcome_desk_candidate_documents.sql.
-- Verifies tenant isolation and human-verification guard for candidate documents.
-- Never run against production.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('a1000000-0000-4000-8000-0000000000a1', 'wd-doc-owner-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('a1000000-0000-4000-8000-0000000000a2', 'wd-doc-admin-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('b1000000-0000-4000-8000-0000000000b1', 'wd-doc-owner-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values
  ('a1000000-0000-4000-8000-000000000001', 'Agency A', 'a1000000-0000-4000-8000-0000000000a1'),
  ('b1000000-0000-4000-8000-000000000002', 'Agency B', 'b1000000-0000-4000-8000-0000000000b1');

insert into public.organization_members (organization_id, user_id, role)
values
  ('a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-0000000000a1', 'owner'),
  ('a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-0000000000a2', 'admin'),
  ('b1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-0000000000b1', 'owner');

insert into public.welcome_desk_hiring_candidates
  (id, owner_id, organization_id, name, role, site, language, contact, stage)
values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-0000000000a1', 'a1000000-0000-4000-8000-000000000001', 'Candidate A', 'Construction worker', 'Berlin', 'bg', 'a@example.invalid', 'new'),
  ('c2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-0000000000b1', 'b1000000-0000-4000-8000-000000000002', 'Candidate B', 'Hotel worker', 'Hamburg', 'ro', 'b@example.invalid', 'new');

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-0000000000a1', true);
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;

insert into public.welcome_desk_candidate_documents
  (candidate_id, organization_id, owner_id, created_by, document_kind, mime, size_bytes, sha256, storage_path, processing_status, source_provenance, paper_signed)
values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-0000000000a1', 'a1000000-0000-4000-8000-0000000000a1', 'cv', 'application/pdf', 123, repeat('a',64), 'a1000000-0000-4000-8000-000000000001/c1000000-0000-4000-8000-000000000001/d1/cv.pdf', 'uploaded', 'cv', false);

do $$
begin
  if (select count(*) from public.welcome_desk_candidate_documents) <> 1 then
    raise exception 'RLS_TEST_FAILED: owner must see own-org candidate documents';
  end if;
end;
$$;

-- SELECT isolation is evaluated independently: org A must not see candidate B or its documents.
do $$
begin
  if (select count(*) from public.welcome_desk_hiring_candidates
      where id = 'c2000000-0000-4000-8000-000000000002') <> 0 then
    raise exception 'RLS_TEST_FAILED: org A can see org B candidate';
  end if;
  if (select count(*) from public.welcome_desk_candidate_documents
      where candidate_id = 'c2000000-0000-4000-8000-000000000002') <> 0 then
    raise exception 'RLS_TEST_FAILED: org A can see org B candidate documents';
  end if;
end;
$$;

-- Cross-tenant candidate B is hidden by candidate SELECT RLS. The BEFORE INSERT
-- tenant guard therefore rejects the hidden candidate first (check_violation/23514);
-- this is a tenant-integrity guard test, not the WITH CHECK test below.
do $$
begin
  begin
    insert into public.welcome_desk_candidate_documents
      (candidate_id, organization_id, owner_id, created_by, document_kind, mime, size_bytes, sha256, storage_path, processing_status, source_provenance, paper_signed)
    values
      ('c2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-0000000000b1', 'a1000000-0000-4000-8000-0000000000a1', 'cv', 'application/pdf', 123, repeat('b',64), 'b1000000-0000-4000-8000-000000000002/c2000000-0000-4000-8000-000000000002/d2/cv.pdf', 'uploaded', 'cv', false);
    raise exception 'RLS_TEST_FAILED: cross-tenant candidate document insert must fail';
  exception
    when check_violation then
      null; -- expected tenant guard rejection (SQLSTATE 23514)
  end;
end;
$$;

-- Prove the INSERT policy itself is active: a visible org-A candidate passes
-- the BEFORE trigger, but created_by != auth.uid() must fail WITH CHECK (42501).
do $$
begin
  begin
    insert into public.welcome_desk_candidate_documents
      (candidate_id, organization_id, owner_id, created_by, document_kind, mime, size_bytes, sha256, storage_path, processing_status, source_provenance, paper_signed)
    values
      ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-0000000000a1', 'b1000000-0000-4000-8000-0000000000b1', 'cv', 'application/pdf', 123, repeat('e',64), 'a1000000-0000-4000-8000-000000000001/c1000000-0000-4000-8000-000000000001/d5/forged-created-by.pdf', 'uploaded', 'cv', false);
    raise exception 'RLS_TEST_FAILED: INSERT policy allowed created_by other than auth.uid()';
  exception
    when insufficient_privilege then
      null; -- expected RLS WITH CHECK rejection (SQLSTATE 42501)
  end;
end;
$$;

-- Paper signature cannot be marked ready without human verification (guard trigger).
do $$
begin
  begin
    insert into public.welcome_desk_candidate_documents
      (candidate_id, organization_id, owner_id, created_by, document_kind, mime, size_bytes, sha256, storage_path, processing_status, source_provenance, paper_signed)
    values
      ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-0000000000a1', 'a1000000-0000-4000-8000-0000000000a1', 'paper_signature', 'application/pdf', 123, repeat('c',64), 'a1000000-0000-4000-8000-000000000001/c1000000-0000-4000-8000-000000000001/d3/contract.pdf', 'ready', 'nachwg_section_2_1_contract', true);
    raise exception 'RLS_TEST_FAILED: unverified paper signature must not be ready';
  exception
    when check_violation then
      null; -- expected guard rejection (SQLSTATE 23514)
  end;
end;
$$;

-- Non-ready paper signature upload without verification is allowed (verification happens later).
insert into public.welcome_desk_candidate_documents
  (candidate_id, organization_id, owner_id, created_by, document_kind, mime, size_bytes, sha256, storage_path, processing_status, source_provenance, paper_signed)
values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-0000000000a1', 'a1000000-0000-4000-8000-0000000000a1', 'paper_signature', 'application/pdf', 123, repeat('d',64), 'a1000000-0000-4000-8000-000000000001/c1000000-0000-4000-8000-000000000001/d4/notice.pdf', 'uploaded', 'schwarzarb_section_2a_notice', true);

do $$
begin
  if (select count(*) from public.welcome_desk_candidate_documents where document_kind = 'paper_signature' and processing_status = 'uploaded') <> 1 then
    raise exception 'RLS_TEST_FAILED: unverified uploaded paper signature should be storable before review';
  end if;
end;
$$;

reset role;
rollback;
