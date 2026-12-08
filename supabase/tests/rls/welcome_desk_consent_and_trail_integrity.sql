-- Run against a disposable migrated database after
-- 20261209090000_welcome_desk_consent_and_trail_integrity.sql. Fixtures roll
-- back; never run against production.
--
-- H3: an HR operator (case owner, session role) cannot forge, alter or delete
--     the worker's Art. 9 consent fact, and the Krankenkasse step stays blocked;
--     the server (service role) still records it and the step then advances.
-- M1: an organization admin cannot write a Decision Trail entry under another
--     user's name, with a null actor, or with a foreign approved_by; a correct
--     entry works and the trail stays append-only.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('d6100000-0000-4000-8000-000000000001', 'wd-int-owner@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('d6100000-0000-4000-8000-000000000002', 'wd-int-admin@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('d6100000-0000-4000-8000-000000000003', 'wd-int-hr@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.organizations (id, name, created_by)
values ('d6200000-0000-4000-8000-000000000001', 'Integrity Agency', 'd6100000-0000-4000-8000-000000000001');

insert into public.organization_members (organization_id, user_id, role)
values
  ('d6200000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000001', 'owner'),
  ('d6200000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000002', 'admin'),
  ('d6200000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000003', 'member');

-- The HR operator owns the case, as in production.
insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values ('d6300000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000003', 'Welcome Desk · Integrity · Berlin', 'document_request', 'de', 'bg', 'd6200000-0000-4000-8000-000000000001', 'unterlagen_erklaeren');

insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language)
values ('d6100000-0000-4000-8000-000000000003', 'd6300000-0000-4000-8000-000000000001', 'krankenkasse', 'todo', 'bg');

insert into public.welcome_desk_hiring_candidates (id, owner_id, organization_id, name, role, site, language, contact, stage)
values ('d6400000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000001', 'd6200000-0000-4000-8000-000000000001', 'Candidate', 'Worker', 'Berlin', 'bg', 'c@example.invalid', 'new');

-- ---------------------------------------------------------------- H3
select set_config('request.jwt.claim.sub', 'd6100000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"d6100000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  begin
    insert into public.extracted_facts (owner_id, case_id, key, value, source_type, critical)
    values ('d6100000-0000-4000-8000-000000000003', 'd6300000-0000-4000-8000-000000000001', 'welcome_desk_art9_consent',
            'welcome-desk-art9-v1|2026-12-09T00:00:00Z', 'user', false);
    raise exception 'RLS_TEST_FAILED: HR must not forge the worker Art. 9 consent';
  exception when insufficient_privilege then
    if sqlerrm not like '%invite path only%' then
      raise exception 'RLS_TEST_FAILED: consent forgery was refused by something other than the guard: %', sqlerrm;
    end if;
  end;

  -- The Krankenkasse step must stay blocked without a genuine consent.
  begin
    update public.welcome_desk_checklist_items set status = 'done'
      where case_id = 'd6300000-0000-4000-8000-000000000001' and step_key = 'krankenkasse';
    raise exception 'RLS_TEST_FAILED: Krankenkasse must stay blocked without consent';
  exception when sqlstate '23514' then null;
  end;

  -- The guard is key-specific: an ordinary fact still works.
  insert into public.extracted_facts (owner_id, case_id, key, value, source_type, critical)
  values ('d6100000-0000-4000-8000-000000000003', 'd6300000-0000-4000-8000-000000000001', 'welcome_desk_integrity_test_fact', 'ok', 'user', false);
end;
$$;

reset role;

-- A service-role write that does NOT come from the worker invite RPC (e.g. the
-- employer/staff confirmFacts path, which uses the admin client) is refused too.
set local role service_role;
do $$
begin
  begin
    insert into public.extracted_facts (owner_id, case_id, key, value, source_type, critical)
    values ('d6100000-0000-4000-8000-000000000003', 'd6300000-0000-4000-8000-000000000001', 'welcome_desk_art9_consent',
            'welcome-desk-art9-v1|2026-12-09T00:00:00Z', 'user', false);
    raise exception 'RLS_TEST_FAILED: a direct service-role insert must not record the Art. 9 consent';
  exception when insufficient_privilege then
    if sqlerrm not like '%invite path only%' then
      raise exception 'RLS_TEST_FAILED: service-role consent insert refused by something other than the guard: %', sqlerrm;
    end if;
  end;
end;
$$;

-- The worker invite/token path records the consent through its dedicated RPC.
do $$
declare v_id uuid;
begin
  v_id := public.welcome_desk_record_worker_art9_consent(
    'd6100000-0000-4000-8000-000000000003', 'd6300000-0000-4000-8000-000000000001',
    'welcome-desk-art9-v1|2026-12-09T00:00:00Z', 'welcome-desk-art9-v1');
  if v_id is null then
    raise exception 'RLS_TEST_FAILED: worker invite RPC must record the consent';
  end if;
  -- The marker must not survive the call.
  if coalesce(current_setting('welcome_desk.art9_worker_origin', true), '') = 'worker_invite' then
    raise exception 'RLS_TEST_FAILED: worker-origin marker leaked past the RPC';
  end if;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', 'd6100000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"d6100000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  -- With a genuine (server-written) consent the step advances.
  update public.welcome_desk_checklist_items set status = 'done'
    where case_id = 'd6300000-0000-4000-8000-000000000001' and step_key = 'krankenkasse';

  -- HR can neither rewrite nor delete the stored consent.
  begin
    update public.extracted_facts set value = 'forged'
      where case_id = 'd6300000-0000-4000-8000-000000000001' and key = 'welcome_desk_art9_consent';
    raise exception 'RLS_TEST_FAILED: HR must not alter the Art. 9 consent';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.extracted_facts
      where case_id = 'd6300000-0000-4000-8000-000000000001' and key = 'welcome_desk_art9_consent';
    raise exception 'RLS_TEST_FAILED: HR must not delete the Art. 9 consent';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;

-- ---------------------------------------------------------------- M1
select set_config('request.jwt.claim.sub', 'd6100000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"d6100000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  v_actor uuid;
begin
  -- Forged approver with a null actor: refused (approved_by is someone else).
  begin
    insert into public.welcome_desk_candidate_agent_events
      (candidate_id, organization_id, actor_id, event_type, idempotency_key, source, approval)
    values ('d6400000-0000-4000-8000-000000000001', 'd6200000-0000-4000-8000-000000000001', null,
            'review_approved', 'int-forged-1', 'test', '{"approved_by":"d6100000-0000-4000-8000-000000000001"}'::jsonb);
    raise exception 'RLS_TEST_FAILED: a forged approved_by must be refused';
  exception when insufficient_privilege then null;
  end;

  -- Actor named as another user: refused.
  begin
    insert into public.welcome_desk_candidate_agent_events
      (candidate_id, organization_id, actor_id, event_type, idempotency_key, source, approval)
    values ('d6400000-0000-4000-8000-000000000001', 'd6200000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000001',
            'review_requested', 'int-forged-2', 'test', null);
    raise exception 'RLS_TEST_FAILED: a foreign actor_id must be refused';
  exception when insufficient_privilege then null;
  end;

  -- Null actor with an honest payload is stamped with the caller.
  insert into public.welcome_desk_candidate_agent_events
    (candidate_id, organization_id, actor_id, event_type, idempotency_key, source, approval)
  values ('d6400000-0000-4000-8000-000000000001', 'd6200000-0000-4000-8000-000000000001', null,
          'review_requested', 'int-honest-1', 'test', null);
  select actor_id into v_actor from public.welcome_desk_candidate_agent_events where idempotency_key = 'int-honest-1';
  if v_actor is distinct from 'd6100000-0000-4000-8000-000000000002'::uuid then
    raise exception 'RLS_TEST_FAILED: actor must be forced to auth.uid(), got %', v_actor;
  end if;

  -- A correct approval by the caller works.
  insert into public.welcome_desk_candidate_agent_events
    (candidate_id, organization_id, actor_id, event_type, idempotency_key, source, approval)
  values ('d6400000-0000-4000-8000-000000000001', 'd6200000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000002',
          'review_approved', 'int-honest-2', 'test', '{"approved_by":"d6100000-0000-4000-8000-000000000002"}'::jsonb);

  -- The trail stays append-only for session roles.
  begin
    delete from public.welcome_desk_candidate_agent_events where idempotency_key = 'int-honest-2';
    raise exception 'RLS_TEST_FAILED: trail entries must not be deletable';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;

-- The server writes the verified user id itself and is unaffected. The local
-- harness gives service_role no table grants, so the privileged session role
-- (not anon/authenticated, which is all the guard keys on) stands in for it.
insert into public.welcome_desk_candidate_agent_events
  (candidate_id, organization_id, actor_id, event_type, idempotency_key, source, approval)
values ('d6400000-0000-4000-8000-000000000001', 'd6200000-0000-4000-8000-000000000001', 'd6100000-0000-4000-8000-000000000002',
        'review_rejected', 'int-server-1', 'test', '{"approved_by":"d6100000-0000-4000-8000-000000000002"}'::jsonb);

rollback;
