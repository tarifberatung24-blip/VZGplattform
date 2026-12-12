begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('a6100000-0000-4000-8000-000000000001', 'wd-deadline-owner-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a6100000-0000-4000-8000-000000000002', 'wd-deadline-admin-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a6100000-0000-4000-8000-000000000003', 'wd-deadline-member-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a6100000-0000-4000-8000-000000000004', 'wd-deadline-worker-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('b6100000-0000-4000-8000-000000000005', 'wd-deadline-owner-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values
  ('a6200000-0000-4000-8000-000000000001', 'Deadline Agency A', 'a6100000-0000-4000-8000-000000000001'),
  ('b6200000-0000-4000-8000-000000000002', 'Deadline Agency B', 'b6100000-0000-4000-8000-000000000005');

insert into public.organization_members (organization_id, user_id, role)
values
  ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000001', 'owner'),
  ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000002', 'admin'),
  ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000003', 'member'),
  ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000004', 'worker'),
  ('b6200000-0000-4000-8000-000000000002', 'b6100000-0000-4000-8000-000000000005', 'owner'),
  ('b6200000-0000-4000-8000-000000000002', 'a6100000-0000-4000-8000-000000000001', 'member');

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values
  ('a6300000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000001', 'Welcome Desk · Deadline A · Berlin', 'document_request', 'de', 'bg', 'a6200000-0000-4000-8000-000000000001', 'unterlagen_erklaeren'),
  ('b6300000-0000-4000-8000-000000000002', 'b6100000-0000-4000-8000-000000000005', 'Welcome Desk · Deadline B · Hamburg', 'document_request', 'de', 'bg', 'b6200000-0000-4000-8000-000000000002', 'unterlagen_erklaeren');

insert into public.welcome_desk_worker_deadlines
  (organization_id, owner_id, case_id, kind, due_date, assignment_start, created_by)
values
  ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000001', 'a6300000-0000-4000-8000-000000000001', 'work_permit', date '2027-01-15', date '2026-01-15', 'a6100000-0000-4000-8000-000000000001');

-- Owner can read, insert, update, and delete a deadline in the owner's organization.
select set_config('request.jwt.claim.sub', 'a6100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a6100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  select count(*) into v_count from public.welcome_desk_worker_deadlines
  where organization_id = 'a6200000-0000-4000-8000-000000000001';
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: organization owner must read own deadlines';
  end if;

  insert into public.welcome_desk_worker_deadlines
    (organization_id, owner_id, case_id, kind, due_date, created_by)
  values
    ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000001', 'a6300000-0000-4000-8000-000000000001', 'a1', date '2027-02-01', 'a6100000-0000-4000-8000-000000000001');

  update public.welcome_desk_worker_deadlines set note = 'Owner update'
  where case_id = 'a6300000-0000-4000-8000-000000000001' and kind = 'work_permit';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: organization owner must update own deadlines';
  end if;

  delete from public.welcome_desk_worker_deadlines
  where case_id = 'a6300000-0000-4000-8000-000000000001' and kind = 'a1';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: organization owner must delete own deadlines';
  end if;
end;
$$;

reset role;

-- Admin can delete; member can insert and update but cannot delete.
select set_config('request.jwt.claim.sub', 'a6100000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"a6100000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  select count(*) into v_count from public.welcome_desk_worker_deadlines
  where organization_id = 'a6200000-0000-4000-8000-000000000001';
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: organization admin must read own deadlines';
  end if;

  update public.welcome_desk_worker_deadlines set note = 'Admin update'
  where case_id = 'a6300000-0000-4000-8000-000000000001' and kind = 'work_permit';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: organization admin must update own deadlines';
  end if;

  insert into public.welcome_desk_worker_deadlines
    (organization_id, owner_id, case_id, kind, due_date, created_by)
  values
    ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000001', 'a6300000-0000-4000-8000-000000000001', 'contract_end', date '2027-03-01', 'a6100000-0000-4000-8000-000000000002');

  delete from public.welcome_desk_worker_deadlines
  where case_id = 'a6300000-0000-4000-8000-000000000001' and kind = 'contract_end';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: organization admin must delete own deadlines';
  end if;
end;
$$;

reset role;

select set_config('request.jwt.claim.sub', 'a6100000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"a6100000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  insert into public.welcome_desk_worker_deadlines
    (organization_id, owner_id, case_id, kind, due_date, created_by)
  values
    ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000001', 'a6300000-0000-4000-8000-000000000001', 'equal_pay', date '2027-04-01', 'a6100000-0000-4000-8000-000000000003');

  update public.welcome_desk_worker_deadlines set due_date = date '2027-04-02'
  where case_id = 'a6300000-0000-4000-8000-000000000001' and kind = 'equal_pay';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: organization member must update own deadlines';
  end if;

  delete from public.welcome_desk_worker_deadlines
  where case_id = 'a6300000-0000-4000-8000-000000000001' and kind = 'equal_pay';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: organization member must not delete deadlines';
  end if;
end;
$$;

reset role;

-- Workers cannot read or write deadlines, and another organization cannot access them.
select set_config('request.jwt.claim.sub', 'a6100000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"a6100000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  select count(*) into v_count from public.welcome_desk_worker_deadlines
  where organization_id = 'a6200000-0000-4000-8000-000000000001';
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: organization worker must not read deadlines';
  end if;

  update public.welcome_desk_worker_deadlines set note = 'Worker update'
  where case_id = 'a6300000-0000-4000-8000-000000000001';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: organization worker must not update deadlines';
  end if;

  begin
    insert into public.welcome_desk_worker_deadlines
      (organization_id, owner_id, case_id, kind, due_date)
    values
      ('a6200000-0000-4000-8000-000000000001', 'a6100000-0000-4000-8000-000000000001', 'a6300000-0000-4000-8000-000000000001', 'hud', date '2027-05-01');
    raise exception 'RLS_TEST_FAILED: organization worker must not insert deadlines';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;

select set_config('request.jwt.claim.sub', 'b6100000-0000-4000-8000-000000000005', true);
select set_config('request.jwt.claims', '{"sub":"b6100000-0000-4000-8000-000000000005","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  select count(*) into v_count from public.welcome_desk_worker_deadlines;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: another organization must not read deadlines';
  end if;

  update public.welcome_desk_worker_deadlines set note = 'Cross-organization update'
  where case_id = 'a6300000-0000-4000-8000-000000000001';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: another organization must not update deadlines';
  end if;
end;
$$;

reset role;

-- A member of two organizations still cannot attach a case to the wrong organization.
select set_config('request.jwt.claim.sub', 'a6100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a6100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  begin
    insert into public.welcome_desk_worker_deadlines
      (organization_id, owner_id, case_id, kind, due_date)
    values
      ('b6200000-0000-4000-8000-000000000002', 'a6100000-0000-4000-8000-000000000001', 'a6300000-0000-4000-8000-000000000001', 'hud', date '2027-05-01');
    raise exception 'RLS_TEST_FAILED: a deadline must not be attached to a different organization case';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;
rollback;
