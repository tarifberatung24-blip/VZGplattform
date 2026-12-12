-- Disposable-DB contract for 20261212200000_welcome_desk_training_center.sql.
-- Run after the migration chain (scripts/ci/migration-dry-run.sh). Never run on a real database.
begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('a7100000-0000-4000-8000-000000000001', 'wd-training-owner-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a7100000-0000-4000-8000-000000000002', 'wd-training-admin-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a7100000-0000-4000-8000-000000000003', 'wd-training-member-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('a7100000-0000-4000-8000-000000000004', 'wd-training-worker-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('b7100000-0000-4000-8000-000000000005', 'wd-training-owner-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values
  ('a7200000-0000-4000-8000-000000000001', 'Training Agency A', 'a7100000-0000-4000-8000-000000000001'),
  ('b7200000-0000-4000-8000-000000000002', 'Training Agency B', 'b7100000-0000-4000-8000-000000000005');

insert into public.organization_members (organization_id, user_id, role)
values
  ('a7200000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000001', 'owner'),
  ('a7200000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000002', 'admin'),
  ('a7200000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000003', 'member'),
  ('a7200000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000004', 'worker'),
  ('b7200000-0000-4000-8000-000000000002', 'b7100000-0000-4000-8000-000000000005', 'owner');

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values
  ('a7300000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000001', 'Welcome Desk · Worker A · Berlin', 'document_request', 'de', 'bg', 'a7200000-0000-4000-8000-000000000001', 'unterlagen_erklaeren'),
  ('b7300000-0000-4000-8000-000000000002', 'b7100000-0000-4000-8000-000000000005', 'Welcome Desk · Worker B · Hamburg', 'document_request', 'de', 'bg', 'b7200000-0000-4000-8000-000000000002', 'unterlagen_erklaeren');

-- Member: creates a training, its version and a draft translation; cannot approve.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_creator uuid;
begin
  insert into public.welcome_desk_trainings (id, organization_id, title)
  values ('a7400000-0000-4000-8000-000000000001', 'a7200000-0000-4000-8000-000000000001', 'Gabelstapler');
  select created_by into v_creator from public.welcome_desk_trainings where id = 'a7400000-0000-4000-8000-000000000001';
  if v_creator is distinct from 'a7100000-0000-4000-8000-000000000003'::uuid then
    raise exception 'RLS_TEST_FAILED: created_by must be the session user';
  end if;

  -- organization_id is inherited from the training, whatever the client sends.
  insert into public.welcome_desk_training_versions (id, training_id, organization_id, version, source_language, source_title, source_body, quiz)
  values ('a7500000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7200000-0000-4000-8000-000000000001', 1, 'de', 'Gabelstapler', 'Nur mit Schein fahren.', '[{"question":"Darf man ohne Schein fahren?","options":["Ja","Nein"],"correct":1}]'::jsonb);

  insert into public.welcome_desk_training_translations (id, version_id, training_id, organization_id, language, title, body, quiz, origin)
  values ('a7600000-0000-4000-8000-000000000001', 'a7500000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7200000-0000-4000-8000-000000000001', 'bg', 'Мотокар', 'Само с книжка.', '[{"question":"Може ли без книжка?","options":["Да","Не"]}]'::jsonb, 'manual');

  begin
    update public.welcome_desk_training_translations set status = 'approved' where id = 'a7600000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: a member must not approve a translation';
  exception when insufficient_privilege then
    null;
  end;

  begin
    insert into public.welcome_desk_training_attempts (assignment_id, organization_id, training_id, version_id, version, language, content_sha256, answers, score_percent, passed, confirmed_read)
    values (gen_random_uuid(), 'a7200000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7500000-0000-4000-8000-000000000001', 1, 'bg', repeat('a', 64), '[1]'::jsonb, 100, true, true);
    raise exception 'RLS_TEST_FAILED: a session user must not write evidence';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;

-- Other tenant: sees nothing and cannot attach a version to A's training.
select set_config('request.jwt.claim.sub', 'b7100000-0000-4000-8000-000000000005', true);
select set_config('request.jwt.claims', '{"sub":"b7100000-0000-4000-8000-000000000005","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  select count(*) into v_count from public.welcome_desk_trainings;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: another organization must not read trainings';
  end if;
  select count(*) into v_count from public.welcome_desk_training_translations;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: another organization must not read translations';
  end if;
  begin
    insert into public.welcome_desk_training_versions (training_id, organization_id, version, source_language, source_title, source_body, quiz)
    values ('a7400000-0000-4000-8000-000000000001', 'b7200000-0000-4000-8000-000000000002', 2, 'de', 'X', 'Y', '[{"question":"Q","options":["a","b"],"correct":0}]'::jsonb);
    raise exception 'RLS_TEST_FAILED: a version must not be attached to another organization training';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;

-- Worker role of A: no direct table access to the staff tables.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  select count(*) into v_count from public.welcome_desk_trainings;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: a worker must not read the staff training tables';
  end if;
end;
$$;

reset role;

-- Admin: approves, publishes and assigns; cannot forge a result; text freezes.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  v_by uuid;
  v_hash text;
  v_status text;
begin
  begin
    insert into public.welcome_desk_training_assignments (organization_id, training_id, version_id, case_id, owner_id, language)
    values ('a7200000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7500000-0000-4000-8000-000000000001', 'a7300000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000001', 'bg');
    raise exception 'RLS_TEST_FAILED: a draft training must not be assignable';
  exception when insufficient_privilege then
    null;
  end;

  update public.welcome_desk_trainings set status = 'published' where id = 'a7400000-0000-4000-8000-000000000001';

  begin
    insert into public.welcome_desk_training_assignments (organization_id, training_id, version_id, case_id, owner_id, language)
    values ('a7200000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7500000-0000-4000-8000-000000000001', 'a7300000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000001', 'bg');
    raise exception 'RLS_TEST_FAILED: an unapproved language must not be assignable';
  exception when insufficient_privilege then
    null;
  end;

  update public.welcome_desk_training_translations set status = 'approved' where id = 'a7600000-0000-4000-8000-000000000001';
  select approved_by, content_sha256 into v_by, v_hash from public.welcome_desk_training_translations where id = 'a7600000-0000-4000-8000-000000000001';
  if v_by is distinct from 'a7100000-0000-4000-8000-000000000002'::uuid or v_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'RLS_TEST_FAILED: approval must record the approver and the content hash';
  end if;

  begin
    insert into public.welcome_desk_training_assignments (organization_id, training_id, version_id, case_id, owner_id, language)
    values ('a7200000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7500000-0000-4000-8000-000000000001', 'b7300000-0000-4000-8000-000000000002', 'b7100000-0000-4000-8000-000000000005', 'bg');
    raise exception 'RLS_TEST_FAILED: another organization case must not be assignable';
  exception when insufficient_privilege then
    null;
  end;

  insert into public.welcome_desk_training_assignments (id, organization_id, training_id, version_id, case_id, owner_id, language)
  values ('a7700000-0000-4000-8000-000000000001', 'a7200000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7500000-0000-4000-8000-000000000001', 'a7300000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000001', 'bg');
  select status into v_status from public.welcome_desk_training_assignments where id = 'a7700000-0000-4000-8000-000000000001';
  if v_status <> 'open' then
    raise exception 'RLS_TEST_FAILED: a new assignment must be open';
  end if;

  begin
    update public.welcome_desk_training_translations set body = 'Geändert' where id = 'a7600000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: an approved translation of an assigned version must be immutable';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.welcome_desk_training_versions set source_body = 'Geändert' where id = 'a7500000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: an assigned version must be immutable';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

-- Result columns are not even granted to session users.
do $$
begin
  begin
    update public.welcome_desk_training_assignments set status = 'passed' where id = 'a7700000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: staff must not forge a passed result';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;

-- Service role (the server, after verifying the worker invite token) records evidence.
do $$
declare v_status text;
begin
  insert into public.welcome_desk_training_attempts (assignment_id, organization_id, training_id, version_id, version, translation_id, language, content_sha256, answers, score_percent, passed, confirmed_read)
  values ('a7700000-0000-4000-8000-000000000001', 'a7200000-0000-4000-8000-000000000001', 'a7400000-0000-4000-8000-000000000001', 'a7500000-0000-4000-8000-000000000001', 1, 'a7600000-0000-4000-8000-000000000001', 'bg', repeat('b', 64), '[1]'::jsonb, 100, true, true);
  update public.welcome_desk_training_assignments
  set status = 'passed', attempts = attempts + 1, score_percent = 100, completed_at = now()
  where id = 'a7700000-0000-4000-8000-000000000001';
  select status into v_status from public.welcome_desk_training_assignments where id = 'a7700000-0000-4000-8000-000000000001';
  if v_status <> 'passed' then
    raise exception 'RLS_TEST_FAILED: the server must record the result';
  end if;
end;
$$;

-- An assignment with evidence cannot be withdrawn by staff.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  delete from public.welcome_desk_training_assignments where id = 'a7700000-0000-4000-8000-000000000001';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'RLS_TEST_FAILED: an assignment with evidence must not be deleted';
  end if;
  select count(*) into v_count from public.welcome_desk_training_attempts;
  if v_count <> 1 then
    raise exception 'RLS_TEST_FAILED: the owner must read the evidence';
  end if;
end;
$$;

reset role;
rollback;
