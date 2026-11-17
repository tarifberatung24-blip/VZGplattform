-- Prepared RLS test for 20261117140000_vollmacht_mvp.sql.
-- Run only on a disposable database after the organizations migration and the
-- Vollmacht center migration. Not executed here. All fixtures roll back.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('81000000-0000-4000-8000-000000000001', 'customer@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('81000000-0000-4000-8000-000000000002', 'advisor@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('81000000-0000-4000-8000-000000000003', 'outsider@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values ('82000000-0000-4000-8000-000000000010', 'Standort Nord', '81000000-0000-4000-8000-000000000002');

insert into public.organization_members (organization_id, user_id, role)
values
  ('82000000-0000-4000-8000-000000000010', '81000000-0000-4000-8000-000000000001', 'worker'),
  ('82000000-0000-4000-8000-000000000010', '81000000-0000-4000-8000-000000000002', 'admin');

set local role service_role;
insert into public.cases (id, owner_id, title, intent, organization_id)
values (
  '83000000-0000-4000-8000-000000000020',
  '81000000-0000-4000-8000-000000000001',
  'Vollmacht case',
  'document_request',
  '82000000-0000-4000-8000-000000000010'
);

insert into public.vollmacht_templates (id, template_key, provider_category, language, version, legal_text, authority_scope, review_status)
values ('84000000-0000-4000-8000-000000000030', 'rls-mvp', 'other', 'de', 78, 'DRAFT', array['provider_information'], 'draft');

insert into public.vollmacht_documents (
  id, document_reference, user_id, case_id, template_id, template_version,
  provider_category, provider_name, representative_snapshot, customer_data,
  authority_scope, organization_id, mandate_purpose, status
) values (
  '85000000-0000-4000-8000-000000000040',
  'HZN-ORG-A',
  '81000000-0000-4000-8000-000000000001',
  '83000000-0000-4000-8000-000000000020',
  '84000000-0000-4000-8000-000000000030',
  78,
  'other',
  'Stadtwerke',
  '{"kind":"vzg-consult","name":"VZG CONSULT"}',
  '{"firstName":"Ana"}',
  array['provider_information'],
  '82000000-0000-4000-8000-000000000010',
  'auskunft',
  'draft'
);

reset role;

-- The advisor in the same organization can read the customer's document.
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  if (select count(*) from public.vollmacht_documents where id = '85000000-0000-4000-8000-000000000040') <> 1 then
    raise exception 'RLS_TEST_FAILED: organization advisor cannot read the shared Vollmacht';
  end if;
end;
$$;

-- An account outside the organization sees nothing.
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.vollmacht_documents) <> 0 then
    raise exception 'RLS_TEST_FAILED: outsider can read an organization Vollmacht';
  end if;
end;
$$;

-- The customer still sees their own document.
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.vollmacht_documents where id = '85000000-0000-4000-8000-000000000040') <> 1 then
    raise exception 'RLS_TEST_FAILED: customer lost access to their own Vollmacht';
  end if;
end;
$$;

rollback;
