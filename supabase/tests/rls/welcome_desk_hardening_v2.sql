-- Run against a disposable migrated database after
-- 20261212090000_welcome_desk_hardening_v2.sql. Fixtures roll back.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('d9100000-0000-4000-8000-000000000001', 'wd-hardening-v2@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, horizon_module)
values ('d9200000-0000-4000-8000-000000000001', 'd9100000-0000-4000-8000-000000000001', 'Welcome Desk hardening test', 'document_request', 'de', 'bg', 'unterlagen_erklaeren');

select set_config('request.jwt.claim.sub', 'd9100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"d9100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  if has_function_privilege(
    'authenticated',
    'public.welcome_desk_record_worker_art9_consent(uuid,uuid,text,text)',
    'EXECUTE'
  ) then
    raise exception 'RLS_TEST_FAILED: authenticated role has execute on the worker consent RPC';
  end if;
  begin
    insert into public.extracted_facts (owner_id, case_id, key, value, source_type, critical)
    values ('d9100000-0000-4000-8000-000000000001', 'd9200000-0000-4000-8000-000000000001', 'welcome_desk_art9_consent',
            'welcome-desk-art9-v1|2026-12-12T00:00:00Z', 'user', false);
    raise exception 'RLS_TEST_FAILED: authenticated case owner wrote Art. 9 consent directly';
  exception when insufficient_privilege then
    if sqlerrm not like '%invite path only%' then
      raise exception 'RLS_TEST_FAILED: authenticated consent write was refused by the wrong guard: %', sqlerrm;
    end if;
  end;
  begin
    perform public.welcome_desk_record_worker_art9_consent(
      'd9100000-0000-4000-8000-000000000001',
      'd9200000-0000-4000-8000-000000000001',
      'welcome-desk-art9-v1|2026-12-12T00:00:00Z',
      'welcome-desk-art9-v1'
    );
    raise exception 'RLS_TEST_FAILED: authenticated case owner invoked the service-only RPC';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

do $$
declare
  v_id uuid;
begin
  begin
    insert into public.extracted_facts (owner_id, case_id, key, value, source_type, critical)
    values ('d9100000-0000-4000-8000-000000000001', 'd9200000-0000-4000-8000-000000000001', 'welcome_desk_art9_consent',
            'welcome-desk-art9-v1|2026-12-12T00:00:00Z', 'user', false);
    raise exception 'RLS_TEST_FAILED: direct service-role insert wrote Art. 9 consent';
  exception when insufficient_privilege then
    if sqlerrm not like '%invite path only%' then
      raise exception 'RLS_TEST_FAILED: direct service-role consent write was refused by the wrong guard: %', sqlerrm;
    end if;
  end;

  v_id := public.welcome_desk_record_worker_art9_consent(
    'd9100000-0000-4000-8000-000000000001',
    'd9200000-0000-4000-8000-000000000001',
    'welcome-desk-art9-v1|2026-12-12T00:00:00Z',
    'welcome-desk-art9-v1'
  );
  if v_id is null then
    raise exception 'RLS_TEST_FAILED: worker invite consent RPC returned no fact id';
  end if;
  if coalesce(current_setting('welcome_desk.art9_worker_origin', true), '') <> '' then
    raise exception 'RLS_TEST_FAILED: worker-origin marker leaked after the RPC';
  end if;

  begin
    update public.extracted_facts set value = 'forged'
      where id = v_id;
    raise exception 'RLS_TEST_FAILED: direct service-role update changed Art. 9 consent';
  exception when insufficient_privilege then
    null;
  end;

  begin
    delete from public.extracted_facts where id = v_id;
    raise exception 'RLS_TEST_FAILED: direct service-role delete removed Art. 9 consent';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;
rollback;
