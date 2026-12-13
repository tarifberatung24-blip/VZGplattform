-- Disposable-DB contract for 20261213010000_welcome_desk_company_rules.sql.
-- Run after the migration chain (scripts/ci/migration-dry-run.sh). Never run on a real database.
begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('a8100000-0000-4000-8000-000000000001', 'wd-rules-owner@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());
insert into public.organizations (id, name, created_by)
values ('a8200000-0000-4000-8000-000000000001', 'Rules Agency', 'a8100000-0000-4000-8000-000000000001');
insert into public.organization_members (organization_id, user_id, role)
values ('a8200000-0000-4000-8000-000000000001', 'a8100000-0000-4000-8000-000000000001', 'owner');

select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a8100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
begin
  -- Company rules: no quiz needed, in the version and in its translation.
  insert into public.welcome_desk_trainings (id, organization_id, title, topic, legal_basis)
  values ('a8400000-0000-4000-8000-000000000001', 'a8200000-0000-4000-8000-000000000001', 'Hausordnung', 'company_rules', 'other');
  insert into public.welcome_desk_training_versions (id, training_id, organization_id, version, source_language, source_title, source_body, quiz)
  values ('a8500000-0000-4000-8000-000000000001', 'a8400000-0000-4000-8000-000000000001', 'a8200000-0000-4000-8000-000000000001', 1, 'de', 'Hausordnung', 'Rauchen nur im Raucherbereich.', '[]');
  insert into public.welcome_desk_training_translations (id, version_id, training_id, organization_id, language, title, body, quiz, origin)
  values ('a8600000-0000-4000-8000-000000000001', 'a8500000-0000-4000-8000-000000000001', 'a8400000-0000-4000-8000-000000000001', 'a8200000-0000-4000-8000-000000000001', 'bg', 'Правилник', 'Пушенето е разрешено само в зоната за пушачи.', '[]', 'manual');

  -- A translation cannot add questions the version does not have.
  begin
    insert into public.welcome_desk_training_translations (version_id, training_id, organization_id, language, title, body, quiz, origin)
    values ('a8500000-0000-4000-8000-000000000001', 'a8400000-0000-4000-8000-000000000001', 'a8200000-0000-4000-8000-000000000001', 'ro', 'Regulament', 'Fumatul doar in zona.', '[{"question":"q","options":["a","b"]}]', 'manual');
    raise exception 'translation quiz length was not checked';
  exception when check_violation then null;
  end;

  -- A quiz-less training cannot be turned into a safety training.
  begin
    update public.welcome_desk_trainings set topic = 'safety' where id = 'a8400000-0000-4000-8000-000000000001';
    raise exception 'topic change was not checked';
  exception when check_violation then null;
  end;

  -- A safety training still needs a question.
  insert into public.welcome_desk_trainings (id, organization_id, title, topic)
  values ('a8400000-0000-4000-8000-000000000002', 'a8200000-0000-4000-8000-000000000001', 'Gabelstapler', 'safety');
  begin
    insert into public.welcome_desk_training_versions (training_id, organization_id, version, source_language, source_title, source_body, quiz)
    values ('a8400000-0000-4000-8000-000000000002', 'a8200000-0000-4000-8000-000000000001', 1, 'de', 'Gabelstapler', 'Nur mit Schein fahren.', '[]');
    raise exception 'empty safety quiz was accepted';
  exception when check_violation then null;
  end;
  insert into public.welcome_desk_training_versions (training_id, organization_id, version, source_language, source_title, source_body, quiz)
  values ('a8400000-0000-4000-8000-000000000002', 'a8200000-0000-4000-8000-000000000001', 1, 'de', 'Gabelstapler', 'Nur mit Schein fahren.', '[{"question":"Schein?","options":["ja","nein"],"correct":0}]');
end;
$$;

reset role;
rollback;
