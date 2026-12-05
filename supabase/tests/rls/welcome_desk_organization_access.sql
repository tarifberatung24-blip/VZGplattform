-- Run against a disposable migrated Supabase database after
-- 20261205100000_welcome_desk_organization_access.sql. Fixtures are rolled
-- back; never run against production.
--
-- Covers two-organization isolation, owner/admin/member/worker permissions,
-- case-linked checklist and messages, hiring restrictions, and audit reads.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('91000000-0000-4000-8000-000000000001', 'wd-org-owner-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('92000000-0000-4000-8000-000000000002', 'wd-org-admin-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('93000000-0000-4000-8000-000000000003', 'wd-org-member-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('94000000-0000-4000-8000-000000000004', 'wd-org-worker-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('95000000-0000-4000-8000-000000000005', 'wd-org-owner-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values
  ('a1000000-0000-4000-8000-000000000001', 'Agency A', '91000000-0000-4000-8000-000000000001'),
  ('b1000000-0000-4000-8000-000000000002', 'Agency B', '95000000-0000-4000-8000-000000000005');

insert into public.organization_members (organization_id, user_id, role)
values
  ('a1000000-0000-4000-8000-000000000001', '91000000-0000-4000-8000-000000000001', 'owner'),
  ('a1000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002', 'admin'),
  ('a1000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000003', 'member'),
  ('a1000000-0000-4000-8000-000000000001', '94000000-0000-4000-8000-000000000004', 'worker'),
  ('b1000000-0000-4000-8000-000000000002', '95000000-0000-4000-8000-000000000005', 'owner');

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values
  ('a2000000-0000-4000-8000-000000000001', '91000000-0000-4000-8000-000000000001', 'Welcome Desk · Worker A · Berlin', 'document_request', 'de', 'bg', 'a1000000-0000-4000-8000-000000000001', 'unterlagen_erklaeren'),
  ('b2000000-0000-4000-8000-000000000002', '95000000-0000-4000-8000-000000000005', 'Welcome Desk · Worker B · Hamburg', 'document_request', 'de', 'ro', 'b1000000-0000-4000-8000-000000000002', 'unterlagen_erklaeren');

insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language)
values
  ('91000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'anmeldung', 'todo', 'bg'),
  ('95000000-0000-4000-8000-000000000005', 'b2000000-0000-4000-8000-000000000002', 'anmeldung', 'todo', 'ro');

insert into public.welcome_desk_site_messages
  (owner_id, case_id, sender_role, original_text, original_lang, translated_text_de, translated_text_worker)
values
  ('91000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'manager', 'Welcome', 'de', 'Welcome', 'Добре дошли'),
  ('95000000-0000-4000-8000-000000000005', 'b2000000-0000-4000-8000-000000000002', 'manager', 'Welcome', 'de', 'Welcome', 'Bun venit');

insert into public.welcome_desk_hiring_candidates
  (owner_id, organization_id, name, role, site, language, contact, stage)
values
  ('91000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Candidate A', 'Nurse', 'Berlin', 'bg', 'a@example.invalid', 'new'),
  ('95000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000002', 'Candidate B', 'Nurse', 'Hamburg', 'ro', 'b@example.invalid', 'new');

insert into public.audit_events (actor_id, case_id, action, metadata)
values ('91000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'welcome_desk_test', '{"test":true}'::jsonb);

do $$
begin
  begin
    insert into public.welcome_desk_hiring_candidates
      (owner_id, organization_id, name, role, site, language, contact, stage, onboarding_case_id)
    values
      ('91000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Cross Org', 'Nurse', 'Berlin', 'bg', 'cross@example.invalid', 'onboarding', 'b2000000-0000-4000-8000-000000000002');
    raise exception 'RLS_TEST_FAILED: candidate must not link to another organization case';
  exception when check_violation then
    null;
  end;
end;
$$;

-- A member (HR Operator) may read/update the shared checklist and participate
-- in manager messaging, but cannot read the hiring pipeline or the other org.
select set_config('request.jwt.claim.sub', '93000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"93000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.welcome_desk_checklist_items) <> 1 then
    raise exception 'RLS_TEST_FAILED: HR Operator must see only its organization checklist';
  end if;
  if (select count(*) from public.welcome_desk_site_messages) <> 1 then
    raise exception 'RLS_TEST_FAILED: HR Operator must see only its organization messages';
  end if;
  if (select count(*) from public.welcome_desk_hiring_candidates) <> 0 then
    raise exception 'RLS_TEST_FAILED: HR Operator must not see hiring candidates';
  end if;
  update public.welcome_desk_checklist_items
    set status = 'done', updated_by = '93000000-0000-4000-8000-000000000003'
    where case_id = 'a2000000-0000-4000-8000-000000000001';
  if not found then
    raise exception 'RLS_TEST_FAILED: HR Operator must update own organization checklist';
  end if;
  insert into public.welcome_desk_site_messages
    (owner_id, case_id, sender_role, original_text, original_lang, translated_text_de, translated_text_worker)
  values
    ('91000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'manager', 'Operator reply', 'de', 'Operator reply', 'Отговор');
  update public.welcome_desk_checklist_items
    set status = 'done'
    where case_id = 'b2000000-0000-4000-8000-000000000002';
  if found then
    raise exception 'RLS_TEST_FAILED: HR Operator must not update another organization';
  end if;
end;
$$;
reset role;

-- HR Manager sees and manages hiring only within its organization. Existing
-- audit events remain visible through the existing organization audit policy.
select set_config('request.jwt.claim.sub', '92000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.welcome_desk_hiring_candidates) <> 1 then
    raise exception 'RLS_TEST_FAILED: HR Manager must see only its organization hiring candidates';
  end if;
  if (select count(*) from public.audit_events where action = 'welcome_desk_test') <> 1 then
    raise exception 'RLS_TEST_FAILED: existing organization audit visibility must remain';
  end if;
  update public.welcome_desk_hiring_candidates
    set stage = 'screening'
    where organization_id = 'a1000000-0000-4000-8000-000000000001';
  if not found then
    raise exception 'RLS_TEST_FAILED: HR Manager must update its organization candidates';
  end if;
end;
$$;
reset role;

-- Company Owner retains organization-level candidate access.
select set_config('request.jwt.claim.sub', '91000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.welcome_desk_hiring_candidates) <> 1 then
    raise exception 'RLS_TEST_FAILED: Company Owner must see its organization candidates';
  end if;
end;
$$;
reset role;

-- Workers have no agency-side Welcome Desk access.
select set_config('request.jwt.claim.sub', '94000000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.welcome_desk_checklist_items) <> 0
     or (select count(*) from public.welcome_desk_site_messages) <> 0
     or (select count(*) from public.welcome_desk_hiring_candidates) <> 0 then
    raise exception 'RLS_TEST_FAILED: worker must not have agency Welcome Desk access';
  end if;
end;
$$;
reset role;

rollback;
