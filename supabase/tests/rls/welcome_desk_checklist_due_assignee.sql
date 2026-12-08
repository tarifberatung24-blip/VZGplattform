-- Run against a disposable migrated database after
-- 20261208100000_welcome_desk_checklist_due_assignee.sql. Fixtures roll back;
-- never run against production.
--
-- Covers: assignee must be staff of the case organization, workers and other
-- organizations' staff are rejected, private cases accept only the owner, the
-- organization's HR operator can set due date + assignee through existing RLS,
-- and another organization still cannot update the row.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('a5100000-0000-4000-8000-000000000001', 'wd-due-owner-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a5100000-0000-4000-8000-000000000002', 'wd-due-member-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a5100000-0000-4000-8000-000000000003', 'wd-due-worker-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('b5100000-0000-4000-8000-000000000004', 'wd-due-owner-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('c5100000-0000-4000-8000-000000000005', 'wd-due-private@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values
  ('a5200000-0000-4000-8000-000000000001', 'Due Agency A', 'a5100000-0000-4000-8000-000000000001'),
  ('b5200000-0000-4000-8000-000000000002', 'Due Agency B', 'b5100000-0000-4000-8000-000000000004');

insert into public.organization_members (organization_id, user_id, role)
values
  ('a5200000-0000-4000-8000-000000000001', 'a5100000-0000-4000-8000-000000000001', 'owner'),
  ('a5200000-0000-4000-8000-000000000001', 'a5100000-0000-4000-8000-000000000002', 'member'),
  ('a5200000-0000-4000-8000-000000000001', 'a5100000-0000-4000-8000-000000000003', 'worker'),
  ('b5200000-0000-4000-8000-000000000002', 'b5100000-0000-4000-8000-000000000004', 'owner');

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values
  ('a5300000-0000-4000-8000-000000000001', 'a5100000-0000-4000-8000-000000000001', 'Welcome Desk · Due A · Berlin', 'document_request', 'de', 'bg', 'a5200000-0000-4000-8000-000000000001', 'unterlagen_erklaeren'),
  ('c5300000-0000-4000-8000-000000000003', 'c5100000-0000-4000-8000-000000000005', 'Welcome Desk · Private · Köln', 'document_request', 'de', 'ro', null, 'unterlagen_erklaeren');

insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language)
values
  ('a5100000-0000-4000-8000-000000000001', 'a5300000-0000-4000-8000-000000000001', 'anmeldung', 'todo', 'bg'),
  ('c5100000-0000-4000-8000-000000000005', 'c5300000-0000-4000-8000-000000000003', 'anmeldung', 'todo', 'ro');

do $$
begin
  -- Staff of the organization may be assigned.
  update public.welcome_desk_checklist_items
    set assignee_id = 'a5100000-0000-4000-8000-000000000002', due_date = date '2027-01-15'
    where case_id = 'a5300000-0000-4000-8000-000000000001' and step_key = 'anmeldung';

  -- A worker of the same organization is rejected.
  begin
    update public.welcome_desk_checklist_items
      set assignee_id = 'a5100000-0000-4000-8000-000000000003'
      where case_id = 'a5300000-0000-4000-8000-000000000001' and step_key = 'anmeldung';
    raise exception 'RLS_TEST_FAILED: worker must not be an assignee';
  exception when sqlstate '23514' then null;
  end;

  -- Staff of another organization is rejected.
  begin
    update public.welcome_desk_checklist_items
      set assignee_id = 'b5100000-0000-4000-8000-000000000004'
      where case_id = 'a5300000-0000-4000-8000-000000000001' and step_key = 'anmeldung';
    raise exception 'RLS_TEST_FAILED: other-organization staff must not be an assignee';
  exception when sqlstate '23514' then null;
  end;

  -- Private case: only the owner.
  update public.welcome_desk_checklist_items
    set assignee_id = 'c5100000-0000-4000-8000-000000000005'
    where case_id = 'c5300000-0000-4000-8000-000000000003' and step_key = 'anmeldung';
  begin
    update public.welcome_desk_checklist_items
      set assignee_id = 'a5100000-0000-4000-8000-000000000001'
      where case_id = 'c5300000-0000-4000-8000-000000000003' and step_key = 'anmeldung';
    raise exception 'RLS_TEST_FAILED: private case must accept only its owner as assignee';
  exception when sqlstate '23514' then null;
  end;

  -- Insert path is guarded too.
  begin
    insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language, assignee_id)
    values ('a5100000-0000-4000-8000-000000000001', 'a5300000-0000-4000-8000-000000000001', 'steuer_id', 'todo', 'bg', 'b5100000-0000-4000-8000-000000000004');
    raise exception 'RLS_TEST_FAILED: insert must reject a foreign assignee';
  exception when sqlstate '23514' then null;
  end;
end;
$$;

-- HR operator (member) of organization A updates due date + assignee via RLS.
select set_config('request.jwt.claim.sub', 'a5100000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"a5100000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  update public.welcome_desk_checklist_items
    set due_date = date '2027-01-20', assignee_id = 'a5100000-0000-4000-8000-000000000001'
    where case_id = 'a5300000-0000-4000-8000-000000000001' and step_key = 'anmeldung';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: HR operator must set due date and assignee in own organization';
  end if;
end;
$$;

reset role;

-- Owner of organization B cannot touch organization A's row.
select set_config('request.jwt.claim.sub', 'b5100000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"b5100000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  update public.welcome_desk_checklist_items
    set due_date = date '2030-01-01'
    where case_id = 'a5300000-0000-4000-8000-000000000001';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: another organization must not update due dates';
  end if;
end;
$$;

reset role;
rollback;
