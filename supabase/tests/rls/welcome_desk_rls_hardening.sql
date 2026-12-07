-- Run only on a disposable migrated Supabase test database after
-- 20261207130000_welcome_desk_rls_hardening.sql. Fixtures roll back; never run
-- against production.
--
-- Reproduces the WD-04 review findings as negative tests:
--   * a member of two organizations cannot move a checklist row across cases;
--   * checklist identity columns (case_id/owner_id/step_key) are immutable;
--   * Krankenkasse cannot advance without an Art. 9 consent fact;
--   * a manager cannot write (or rewrite) a worker pulse tag;
--   * workers and other owners keep their existing boundaries.
--
-- Failing before the migration / passing after it is the evidence that the
-- triggers, not the API, close these paths.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('81000000-0000-4000-8000-000000000001', 'wd-harden-owner-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('82000000-0000-4000-8000-000000000002', 'wd-harden-member-ab@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('83000000-0000-4000-8000-000000000003', 'wd-harden-owner-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('84000000-0000-4000-8000-000000000004', 'wd-harden-worker-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values
  ('a3000000-0000-4000-8000-000000000001', 'Harden Agency A', '81000000-0000-4000-8000-000000000001'),
  ('b3000000-0000-4000-8000-000000000002', 'Harden Agency B', '83000000-0000-4000-8000-000000000003');

insert into public.organization_members (organization_id, user_id, role)
values
  ('a3000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', 'owner'),
  ('a3000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000002', 'member'),
  ('a3000000-0000-4000-8000-000000000001', '84000000-0000-4000-8000-000000000004', 'worker'),
  ('b3000000-0000-4000-8000-000000000002', '83000000-0000-4000-8000-000000000003', 'owner'),
  ('b3000000-0000-4000-8000-000000000002', '82000000-0000-4000-8000-000000000002', 'member');

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values
  ('a4000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001', 'Welcome Desk · Worker A · Berlin', 'document_request', 'de', 'bg', 'a3000000-0000-4000-8000-000000000001', 'unterlagen_erklaeren'),
  ('b4000000-0000-4000-8000-000000000002', '83000000-0000-4000-8000-000000000003', 'Welcome Desk · Worker B · Hamburg', 'document_request', 'de', 'ro', 'b3000000-0000-4000-8000-000000000002', 'unterlagen_erklaeren');

insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language)
values
  ('81000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'anmeldung', 'todo', 'bg'),
  ('81000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'krankenkasse', 'todo', 'bg'),
  ('83000000-0000-4000-8000-000000000003', 'b4000000-0000-4000-8000-000000000002', 'anmeldung', 'todo', 'ro');

-- 1. A member of both organizations must not move a checklist row from case A
--    to case B, nor rename its step. Before the trigger both updates pass RLS.
select set_config('request.jwt.claim.sub', '82000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"82000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    update public.welcome_desk_checklist_items
      set case_id = 'b4000000-0000-4000-8000-000000000002',
          owner_id = '83000000-0000-4000-8000-000000000003'
      where case_id = 'a4000000-0000-4000-8000-000000000001'
        and step_key = 'anmeldung';
    raise exception 'RLS_TEST_FAILED: cross-organization checklist transfer was allowed';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.welcome_desk_checklist_items
      set step_key = 'bankkonto'
      where case_id = 'a4000000-0000-4000-8000-000000000001'
        and step_key = 'anmeldung';
    raise exception 'RLS_TEST_FAILED: checklist step_key was mutable';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

-- 2. Krankenkasse done/in_progress needs a stored Art. 9 consent fact. The
--    manager who owns the case is blocked first, then allowed once the fact is
--    written (as the worker/admin flow does).
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    update public.welcome_desk_checklist_items
      set status = 'in_progress'
      where case_id = 'a4000000-0000-4000-8000-000000000001'
        and step_key = 'krankenkasse';
    raise exception 'RLS_TEST_FAILED: Krankenkasse advanced without Art. 9 consent';
  exception when check_violation then
    null;
  end;
end;
$$;
reset role;

insert into public.extracted_facts (owner_id, case_id, key, value, evidence, source_type, critical)
values (
  '81000000-0000-4000-8000-000000000001',
  'a4000000-0000-4000-8000-000000000001',
  'welcome_desk_art9_consent',
  'welcome-desk-art9-v1',
  'welcome-desk-art9-v1',
  'user',
  false
);

set local role authenticated;
do $$
begin
  update public.welcome_desk_checklist_items
    set status = 'in_progress'
    where case_id = 'a4000000-0000-4000-8000-000000000001'
      and step_key = 'krankenkasse';
  if not found then
    raise exception 'RLS_TEST_FAILED: Krankenkasse must advance once Art. 9 consent exists';
  end if;
end;
$$;
reset role;

-- 3. Managers cannot write a worker pulse tag, on insert or on update. A plain
--    manager message with no pulse stays allowed.
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    insert into public.welcome_desk_site_messages
      (owner_id, case_id, sender_role, status_tag, original_text, original_lang, translated_text_de, translated_text_worker)
    values
      ('81000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'manager', 'on_site', 'Manager pulse', 'de', 'Manager pulse', 'Manager pulse');
    raise exception 'RLS_TEST_FAILED: manager insert with a worker pulse tag was allowed';
  exception when insufficient_privilege then
    null;
  end;

  begin
    insert into public.welcome_desk_site_messages
      (owner_id, case_id, sender_role, original_text, original_lang, translated_text_de, translated_text_worker)
    values
      ('81000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'worker', 'Manager impersonating worker', 'de', 'Manager impersonating worker', 'Manager impersonating worker');
    raise exception 'RLS_TEST_FAILED: manager could impersonate a worker message';
  exception when insufficient_privilege then
    null;
  end;

  insert into public.welcome_desk_site_messages
    (owner_id, case_id, sender_role, original_text, original_lang, translated_text_de, translated_text_worker)
  values
    ('81000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'manager', 'Manager reply', 'de', 'Manager reply', 'Manager reply');

  begin
    update public.welcome_desk_site_messages
      set status_tag = 'done'
      where case_id = 'a4000000-0000-4000-8000-000000000001'
        and sender_role = 'manager';
    raise exception 'RLS_TEST_FAILED: manager could rewrite a message into a worker pulse';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

-- 4. Workers keep no agency-side write path, even with an authenticated
--    session. The invite-token flow writes through the service role instead.
select set_config('request.jwt.claim.sub', '84000000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claims', '{"sub":"84000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    insert into public.welcome_desk_site_messages
      (owner_id, case_id, sender_role, original_text, original_lang, translated_text_de, translated_text_worker)
    values
      ('81000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'manager', 'Worker write', 'de', 'Worker write', 'Worker write');
    raise exception 'RLS_TEST_FAILED: worker must not write agency messages';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.welcome_desk_checklist_items
      set status = 'done'
      where case_id = 'a4000000-0000-4000-8000-000000000001';
    if found then
      raise exception 'RLS_TEST_FAILED: worker must not update the agency checklist';
    end if;
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

rollback;
