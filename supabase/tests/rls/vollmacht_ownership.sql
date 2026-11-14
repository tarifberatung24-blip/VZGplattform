-- Run only on a disposable Supabase test database after the project migrations and
-- 20261114090000_vollmacht_center.sql. This test is prepared, not executed here.
-- All fixtures roll back. No production migration or data is touched.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('71000000-0000-4000-8000-000000000001', 'vollmacht-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('72000000-0000-4000-8000-000000000002', 'vollmacht-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

insert into public.vollmacht_templates (id, template_key, provider_category, language, version, legal_text, authority_scope, review_status)
values ('73000000-0000-4000-8000-000000000003', 'rls-test', 'other', 'de', 77, 'DRAFT – NOT SIGNABLE', array['provider_information'], 'draft');

set local role service_role;
insert into public.cases (id, owner_id, title, intent)
values
  ('76000000-0000-4000-8000-000000000006', '71000000-0000-4000-8000-000000000001', 'Vollmacht case A', 'document_request'),
  ('77000000-0000-4000-8000-000000000007', '72000000-0000-4000-8000-000000000002', 'Vollmacht case B', 'document_request');
insert into public.providers (id, name, category)
values ('78000000-0000-4000-8000-000000000008', 'Provider A', 'other');

insert into public.vollmacht_documents (
  id, document_reference, user_id, case_id, provider_id, template_id, template_version,
  provider_category, provider_name, representative_snapshot, customer_data,
  authority_scope, draft_sha256, storage_path
) values
  ('74000000-0000-4000-8000-000000000004', 'HZN-RLS-A', '71000000-0000-4000-8000-000000000001', '76000000-0000-4000-8000-000000000006', '78000000-0000-4000-8000-000000000008', '73000000-0000-4000-8000-000000000003', 77, 'other', 'Provider A', '{"kind":"other","name":"Representative A"}', '{"firstName":"Anna"}', array['provider_information'], repeat('a', 64), '71000000-0000-4000-8000-000000000001/76000000-0000-4000-8000-000000000006/vollmacht/74000000-0000-4000-8000-000000000004/draft.pdf'),
  ('75000000-0000-4000-8000-000000000005', 'HZN-RLS-B', '72000000-0000-4000-8000-000000000002', '77000000-0000-4000-8000-000000000007', null, '73000000-0000-4000-8000-000000000003', 77, 'other', 'Provider B', '{"kind":"other","name":"Representative B"}', '{"firstName":"Boris"}', array['provider_information'], repeat('b', 64), '72000000-0000-4000-8000-000000000002/77000000-0000-4000-8000-000000000007/vollmacht/75000000-0000-4000-8000-000000000005/draft.pdf');

do $$
begin
  begin
    insert into public.vollmacht_documents (
      id, document_reference, user_id, case_id, template_id, template_version,
      provider_category, provider_name, representative_snapshot, customer_data, authority_scope
    ) values (
      '79000000-0000-4000-8000-000000000009', 'HZN-RLS-CROSS',
      '71000000-0000-4000-8000-000000000001', '77000000-0000-4000-8000-000000000007',
      '73000000-0000-4000-8000-000000000003', 77, 'other', 'Provider B',
      '{"kind":"other","name":"Representative B"}', '{"firstName":"Anna"}', array['provider_information']
    );
    raise exception 'RLS_TEST_FAILED: cross-user case relationship was accepted';
  exception when foreign_key_violation then
    null;
  end;
end;
$$;
insert into public.vollmacht_events (document_id, user_id, event_type)
values
  ('74000000-0000-4000-8000-000000000004', '71000000-0000-4000-8000-000000000001', 'created'),
  ('75000000-0000-4000-8000-000000000005', '72000000-0000-4000-8000-000000000002', 'created');
reset role;

select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"71000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into storage.objects (bucket_id, name)
values ('generated-documents', '71000000-0000-4000-8000-000000000001/76000000-0000-4000-8000-000000000006/vollmacht/74000000-0000-4000-8000-000000000004/draft.pdf');
do $$
begin
  begin
    insert into storage.objects (bucket_id, name)
    values ('generated-documents', '72000000-0000-4000-8000-000000000002/77000000-0000-4000-8000-000000000007/vollmacht/75000000-0000-4000-8000-000000000005/draft.pdf');
    raise exception 'RLS_TEST_FAILED: customer A must not write customer B Storage path';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

do $$
begin
  if (select count(*) from public.vollmacht_documents) <> 1 then
    raise exception 'RLS_TEST_FAILED: customer A must see exactly one own Vollmacht';
  end if;
  if (select count(*) from public.vollmacht_events) <> 1 then
    raise exception 'RLS_TEST_FAILED: customer A must see exactly one own event';
  end if;
  if has_table_privilege(current_user, 'public.vollmacht_documents', 'INSERT') then
    raise exception 'RLS_TEST_FAILED: customers must not directly insert signature-bearing documents';
  end if;
  if has_table_privilege(current_user, 'public.vollmacht_documents', 'DELETE') then
    raise exception 'RLS_TEST_FAILED: document deletion must go through the server to remove its private PDF';
  end if;
  if has_table_privilege(current_user, 'public.vollmacht_campaign_events', 'INSERT') then
    raise exception 'RLS_TEST_FAILED: campaign funnel events must be server-attributed';
  end if;
  if has_function_privilege(current_user, 'public.complete_vollmacht_signature(uuid,uuid,timestamptz,text,uuid,text,text,text,text,text,inet,text,boolean,double precision,double precision,double precision,boolean)', 'EXECUTE') then
    raise exception 'RLS_TEST_FAILED: authenticated users must not execute the privileged signing RPC';
  end if;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '72000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"72000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
insert into storage.objects (bucket_id, name)
values ('generated-documents', '72000000-0000-4000-8000-000000000002/77000000-0000-4000-8000-000000000007/vollmacht/75000000-0000-4000-8000-000000000005/draft.pdf');
do $$
begin
  if (select count(*) from public.vollmacht_documents) <> 1 then
    raise exception 'RLS_TEST_FAILED: customer B must see exactly one own Vollmacht';
  end if;
  if exists (select 1 from public.vollmacht_documents where id = '74000000-0000-4000-8000-000000000004') then
    raise exception 'RLS_TEST_FAILED: customer B must not see customer A document';
  end if;
  if (select count(*) from storage.objects where bucket_id = 'generated-documents' and name like '72000000-0000-4000-8000-000000000002/%') <> 1 then
    raise exception 'RLS_TEST_FAILED: customer B must see its own Storage object';
  end if;
  if exists (select 1 from storage.objects where bucket_id = 'generated-documents' and name like '71000000-0000-4000-8000-000000000001/%') then
    raise exception 'RLS_TEST_FAILED: customer B must not see customer A Storage object';
  end if;
end;
$$;
reset role;

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
insert into public.vollmacht_campaign_events (event_type, locale, utm_source)
values ('landing_visit', 'bg', 'eve_fb');
do $$
begin
  begin
    insert into public.vollmacht_campaign_events (event_type, locale)
    values ('registration_conversion', 'bg');
    raise exception 'RLS_TEST_FAILED: anon must not forge an authenticated conversion';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

rollback;
