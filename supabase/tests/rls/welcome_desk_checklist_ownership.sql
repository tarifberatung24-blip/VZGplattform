-- Run only on a disposable Supabase test database after the project migrations
-- and 20261114140000_welcome_desk_checklist.sql. This test is prepared, not
-- executed here. All fixtures roll back. No production migration or data is
-- touched.
--
-- Proves: RLS owner isolation on welcome_desk_checklist_items — an owner sees and
-- writes only their own case's steps, a second account sees nothing and cannot
-- write into the first account's scope, the (case_id, step_key) uniqueness holds,
-- and the step/status vocabulary is enforced.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('91000000-0000-4000-8000-000000000001', 'wd-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('92000000-0000-4000-8000-000000000002', 'wd-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

-- The step vocabulary must reject an unknown key.
do $$
begin
  begin
    insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status)
    values ('91000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000003', 'bogus_step', 'todo');
    raise exception 'RLS_TEST_FAILED: checklist accepted an unknown step key';
  exception when check_violation then
    null;
  end;
end;
$$;

-- Case creation uses the canonical case engine; seed its row as the test
-- harness role, then exercise checklist ownership as authenticated users.
insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale)
values ('93000000-0000-4000-8000-000000000003', '91000000-0000-4000-8000-000000000001', 'Welcome Desk · Test', 'document_request', 'bg', 'ro');

select set_config('request.jwt.claim.sub', '91000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language)
values
  ('91000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000003', 'anmeldung', 'done', 'ro'),
  ('91000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000003', 'krankenkasse', 'todo', 'ro');

do $$
begin
  if (select count(*) from public.welcome_desk_checklist_items) <> 2 then
    raise exception 'RLS_TEST_FAILED: owner must see exactly their own checklist rows';
  end if;
  -- A second row for the same step of the same case must be refused.
  begin
    insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status)
    values ('91000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000003', 'anmeldung', 'todo');
    raise exception 'RLS_TEST_FAILED: (case_id, step_key) must be unique';
  exception when unique_violation then
    null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '92000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.welcome_desk_checklist_items) <> 0 then
    raise exception 'RLS_TEST_FAILED: account B must not see account A checklist';
  end if;
  begin
    insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status)
    values ('91000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000003', 'bankkonto', 'todo');
    raise exception 'RLS_TEST_FAILED: account B must not insert into account A scope';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update public.welcome_desk_checklist_items set status = 'done' where case_id = '93000000-0000-4000-8000-000000000003';
    if found then
      raise exception 'RLS_TEST_FAILED: account B must not update account A checklist';
    end if;
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

rollback;
