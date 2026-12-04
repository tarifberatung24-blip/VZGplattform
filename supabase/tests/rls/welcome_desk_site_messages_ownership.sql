-- Run only on a disposable Supabase test database after the project migrations
-- and 20261204121500_welcome_desk_site_messages.sql. All fixtures roll back.
--
-- Proves owner isolation, manager-only inserts, and Realtime publication membership.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('94000000-0000-4000-8000-000000000001', 'wd-msg-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('95000000-0000-4000-8000-000000000002', 'wd-msg-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale)
values ('96000000-0000-4000-8000-000000000003', '94000000-0000-4000-8000-000000000001', 'Welcome Desk · Test', 'document_request', 'bg', 'ro');

select set_config('request.jwt.claim.sub', '94000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into public.welcome_desk_site_messages (
  owner_id, case_id, sender_role, status_tag, original_text, original_lang,
  translated_text_de, translated_text_worker
)
values (
  '94000000-0000-4000-8000-000000000001',
  '96000000-0000-4000-8000-000000000003',
  'manager',
  null,
  'Bitte warten Sie hier.',
  'de',
  'Bitte warten Sie hier.',
  'Așteptați aici, vă rog.'
);

do $$
begin
  if (select count(*) from public.welcome_desk_site_messages) <> 1 then
    raise exception 'RLS_TEST_FAILED: owner must see their own message';
  end if;
  begin
    insert into public.welcome_desk_site_messages (
      owner_id, case_id, sender_role, original_text, original_lang,
      translated_text_de, translated_text_worker
    )
    values (
      '94000000-0000-4000-8000-000000000001',
      '96000000-0000-4000-8000-000000000003',
      'worker',
      'Worker-authenticated insert',
      'ro',
      'Worker-authenticated insert',
      'Worker-authenticated insert'
    );
    raise exception 'RLS_TEST_FAILED: authenticated clients must not impersonate worker inserts';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '95000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  if (select count(*) from public.welcome_desk_site_messages) <> 0 then
    raise exception 'RLS_TEST_FAILED: another owner must not read the message';
  end if;
  begin
    insert into public.welcome_desk_site_messages (
      owner_id, case_id, sender_role, original_text, original_lang,
      translated_text_de, translated_text_worker
    )
    values (
      '94000000-0000-4000-8000-000000000001',
      '96000000-0000-4000-8000-000000000003',
      'manager',
      'Cross-owner insert',
      'de',
      'Cross-owner insert',
      'Cross-owner insert'
    );
    raise exception 'RLS_TEST_FAILED: another owner must not insert into this scope';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'welcome_desk_site_messages'
  ) then
    raise exception 'RLS_TEST_FAILED: site messages must be in supabase_realtime';
  end if;
end;
$$;

rollback;
