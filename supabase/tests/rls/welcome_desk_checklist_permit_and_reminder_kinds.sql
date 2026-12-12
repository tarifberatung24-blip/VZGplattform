-- Run against the disposable migrated database; fixtures roll back.
begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values (
  'd6100000-0000-4000-8000-000000000001',
  'wd-permit-check@example.invalid',
  'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()
);

insert into public.organizations (id, name, created_by)
values (
  'd6200000-0000-4000-8000-000000000001',
  'Permit and reminder test org',
  'd6100000-0000-4000-8000-000000000001'
);

insert into public.cases (id, owner_id, title, intent, ui_locale, conversation_locale, organization_id, horizon_module)
values (
  'd6300000-0000-4000-8000-000000000001',
  'd6100000-0000-4000-8000-000000000001',
  'Welcome Desk · Permit constraint test',
  'document_request',
  'de',
  'bg',
  'd6200000-0000-4000-8000-000000000001',
  'unterlagen_erklaeren'
);

do $$
begin
  insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language)
  values (
    'd6100000-0000-4000-8000-000000000001',
    'd6300000-0000-4000-8000-000000000001',
    'arbeitserlaubnis',
    'todo',
    'de'
  );

  begin
    insert into public.welcome_desk_checklist_items (owner_id, case_id, step_key, status, worker_language)
    values (
      'd6100000-0000-4000-8000-000000000001',
      'd6300000-0000-4000-8000-000000000001',
      'invalid_step',
      'todo',
      'de'
    );
    raise exception 'RLS_TEST_FAILED: invalid checklist step must be rejected';
  exception when check_violation then null;
  end;

  insert into public.welcome_desk_notifications (organization_id, recipient_user_id, kind, title, body, dedupe_key)
  values
    (
      'd6200000-0000-4000-8000-000000000001',
      'd6100000-0000-4000-8000-000000000001',
      'checklist_reminder',
      'Checklist reminder',
      'A checklist step needs attention.',
      'wd-checklist-reminder-test'
    ),
    (
      'd6200000-0000-4000-8000-000000000001',
      'd6100000-0000-4000-8000-000000000001',
      'deadline_reminder',
      'Deadline reminder',
      'A deadline is approaching.',
      'wd-deadline-reminder-test'
    );

  begin
    insert into public.welcome_desk_notifications (organization_id, recipient_user_id, kind, title, body, dedupe_key)
    values (
      'd6200000-0000-4000-8000-000000000001',
      'd6100000-0000-4000-8000-000000000001',
      'invalid_kind',
      'Invalid notification',
      'This row must be rejected.',
      'wd-invalid-notification-test'
    );
    raise exception 'RLS_TEST_FAILED: invalid notification kind must be rejected';
  exception when check_violation then null;
  end;
end;
$$;

rollback;
