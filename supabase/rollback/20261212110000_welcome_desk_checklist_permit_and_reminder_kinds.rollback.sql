-- Rollback for 20261212110000_welcome_desk_checklist_permit_and_reminder_kinds.sql.

do $$
begin
  if to_regclass('public.welcome_desk_checklist_items') is not null then
    -- Remove rows using the newly allowed value before restoring the old CHECK.
    delete from public.welcome_desk_checklist_items
    where step_key = 'arbeitserlaubnis';

    alter table public.welcome_desk_checklist_items
      drop constraint if exists welcome_desk_checklist_items_step_key_check_v2;

    if not exists (
      select 1
      from pg_constraint
      where conrelid = to_regclass('public.welcome_desk_checklist_items')
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%step_key%'
        and pg_get_constraintdef(oid) like '%anmeldung%'
        and pg_get_constraintdef(oid) like '%kindergeld%'
        and pg_get_constraintdef(oid) not like '%arbeitserlaubnis%'
    ) then
      alter table public.welcome_desk_checklist_items
        add constraint welcome_desk_checklist_items_step_key_check
        check (step_key in (
          'anmeldung', 'steuer_id', 'sv_nummer', 'krankenkasse',
          'bankkonto', 'kindergeld'
        ));
    end if;
  end if;

  if to_regclass('public.welcome_desk_notifications') is not null then
    -- Remove notifications using either newly allowed kind before restoring the old CHECK.
    delete from public.welcome_desk_notifications
    where kind in ('checklist_reminder', 'deadline_reminder');

    alter table public.welcome_desk_notifications
      drop constraint if exists welcome_desk_notifications_kind_check_v2;

    if not exists (
      select 1
      from pg_constraint
      where conrelid = to_regclass('public.welcome_desk_notifications')
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%kind%'
        and pg_get_constraintdef(oid) like '%review_requested%'
        and pg_get_constraintdef(oid) like '%onboarding_status%'
        and pg_get_constraintdef(oid) not like '%checklist_reminder%'
        and pg_get_constraintdef(oid) not like '%deadline_reminder%'
    ) then
      alter table public.welcome_desk_notifications
        add constraint welcome_desk_notifications_kind_check
        check (kind in (
          'review_requested', 'review_decided', 'document_status', 'onboarding_status'
        ));
    end if;
  end if;
end;
$$;
