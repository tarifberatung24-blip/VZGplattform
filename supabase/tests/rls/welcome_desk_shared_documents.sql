-- Disposable-DB contract for 20261213020000_welcome_desk_shared_documents.sql.
-- Run after the migration chain (scripts/ci/migration-dry-run.sh). Never run on a real database.
begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('a9100000-0000-4000-8000-000000000001', 'wd-docs-owner-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a9100000-0000-4000-8000-000000000002', 'wd-docs-admin-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a9100000-0000-4000-8000-000000000003', 'wd-docs-member-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('b9100000-0000-4000-8000-000000000004', 'wd-docs-owner-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());
insert into public.organizations (id, name, created_by)
values
  ('a9200000-0000-4000-8000-000000000001', 'Docs Agency A', 'a9100000-0000-4000-8000-000000000001'),
  ('b9200000-0000-4000-8000-000000000002', 'Docs Agency B', 'b9100000-0000-4000-8000-000000000004');
insert into public.organization_members (organization_id, user_id, role)
values
  ('a9200000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001', 'owner'),
  ('a9200000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000002', 'admin'),
  ('a9200000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000003', 'member'),
  ('b9200000-0000-4000-8000-000000000002', 'b9100000-0000-4000-8000-000000000004', 'owner');
insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values
  ('a9300000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001', 'Welcome Desk · Worker A · Berlin', 'document_request', 'de', 'bg', 'a9200000-0000-4000-8000-000000000001', 'unterlagen_erklaeren'),
  ('b9300000-0000-4000-8000-000000000002', 'b9100000-0000-4000-8000-000000000004', 'Welcome Desk · Worker B · Hamburg', 'document_request', 'de', 'bg', 'b9200000-0000-4000-8000-000000000002', 'unterlagen_erklaeren');
insert into public.source_documents (id, owner_id, case_id, path, mime, size_bytes, sha256)
values
  ('a9400000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001', 'a9300000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001/a9300000-0000-4000-8000-000000000001/a/vertrag.pdf', 'application/pdf', 10, repeat('a', 64)),
  ('a9400000-0000-4000-8000-000000000002', 'a9100000-0000-4000-8000-000000000001', 'a9300000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001/a9300000-0000-4000-8000-000000000001/b/anlage.pdf', 'application/pdf', 10, repeat('b', 64)),
  ('b9400000-0000-4000-8000-000000000003', 'b9100000-0000-4000-8000-000000000004', 'b9300000-0000-4000-8000-000000000002', 'b9100000-0000-4000-8000-000000000004/b9300000-0000-4000-8000-000000000002/c/x.pdf', 'application/pdf', 10, repeat('c', 64));

-- Member of A shares a document with worker A.
select set_config('request.jwt.claim.sub', 'a9100000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"a9100000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;
do $$
declare v_by uuid; v_ack timestamptz;
begin
  insert into public.welcome_desk_shared_documents (id, organization_id, case_id, owner_id, document_id, title, kind)
  values ('a9500000-0000-4000-8000-000000000001', 'a9200000-0000-4000-8000-000000000001', 'a9300000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001', 'a9400000-0000-4000-8000-000000000001', 'Arbeitsvertrag', 'contract');
  select shared_by, acknowledged_at into v_by, v_ack from public.welcome_desk_shared_documents where id = 'a9500000-0000-4000-8000-000000000001';
  if v_by is distinct from 'a9100000-0000-4000-8000-000000000003'::uuid or v_ack is not null then
    raise exception 'RLS_TEST_FAILED: shared_by must be the session user';
  end if;

  -- A document of another tenant's case cannot be attached.
  begin
    insert into public.welcome_desk_shared_documents (organization_id, case_id, owner_id, document_id, title)
    values ('a9200000-0000-4000-8000-000000000001', 'a9300000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001', 'b9400000-0000-4000-8000-000000000003', 'x');
    raise exception 'RLS_TEST_FAILED: foreign document accepted';
  exception when insufficient_privilege then null;
  end;

  -- Nor can a case of another organization.
  begin
    insert into public.welcome_desk_shared_documents (organization_id, case_id, owner_id, document_id, title)
    values ('b9200000-0000-4000-8000-000000000002', 'b9300000-0000-4000-8000-000000000002', 'b9100000-0000-4000-8000-000000000004', 'b9400000-0000-4000-8000-000000000003', 'x');
    raise exception 'RLS_TEST_FAILED: foreign organization accepted';
  exception when insufficient_privilege then null;
  end;

  -- A session user cannot confirm receipt.
  begin
    update public.welcome_desk_shared_documents set acknowledged_at = now() where id = 'a9500000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: staff confirmed a receipt';
  exception when insufficient_privilege then null;
  end;

  -- A member cannot withdraw a share.
  delete from public.welcome_desk_shared_documents where id = 'a9500000-0000-4000-8000-000000000001';
  if not exists (select 1 from public.welcome_desk_shared_documents where id = 'a9500000-0000-4000-8000-000000000001') then
    raise exception 'RLS_TEST_FAILED: member withdrew a share';
  end if;

  insert into public.welcome_desk_shared_documents (id, organization_id, case_id, owner_id, document_id, title, kind)
  values ('a9500000-0000-4000-8000-000000000002', 'a9200000-0000-4000-8000-000000000001', 'a9300000-0000-4000-8000-000000000001', 'a9100000-0000-4000-8000-000000000001', 'a9400000-0000-4000-8000-000000000002', 'Anlage', 'annex');
end;
$$;
reset role;

-- Organization B sees nothing of A.
select set_config('request.jwt.claim.sub', 'b9100000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"b9100000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if exists (select 1 from public.welcome_desk_shared_documents) then
    raise exception 'RLS_TEST_FAILED: another tenant can read shares';
  end if;
end;
$$;
reset role;

-- The server (service role) confirms receipt of the first document.
set local role service_role;
update public.welcome_desk_shared_documents set acknowledged_at = now() where id = 'a9500000-0000-4000-8000-000000000001';
do $$
begin
  begin
    update public.welcome_desk_shared_documents set acknowledged_at = null where id = 'a9500000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: a confirmed receipt was cleared';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

-- Admin of A withdraws only the unconfirmed share.
select set_config('request.jwt.claim.sub', 'a9100000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"a9100000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  delete from public.welcome_desk_shared_documents where id in ('a9500000-0000-4000-8000-000000000001', 'a9500000-0000-4000-8000-000000000002');
  if not exists (select 1 from public.welcome_desk_shared_documents where id = 'a9500000-0000-4000-8000-000000000001') then
    raise exception 'RLS_TEST_FAILED: a confirmed share was deleted';
  end if;
  if exists (select 1 from public.welcome_desk_shared_documents where id = 'a9500000-0000-4000-8000-000000000002') then
    raise exception 'RLS_TEST_FAILED: admin could not withdraw an unconfirmed share';
  end if;
end;
$$;
reset role;

rollback;
