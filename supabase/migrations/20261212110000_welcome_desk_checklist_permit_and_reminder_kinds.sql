-- Optional work-permit checklist step and reminder notification kinds.
-- Additive and idempotent. Existing table state and policies are preserved.

do $$
declare
  v_constraint record;
begin
  if to_regclass('public.welcome_desk_checklist_items') is not null then
    for v_constraint in
      select conname
      from pg_constraint
      where conrelid = to_regclass('public.welcome_desk_checklist_items')
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%step_key%'
        and pg_get_constraintdef(oid) like '%anmeldung%'
        and pg_get_constraintdef(oid) like '%kindergeld%'
    loop
      execute format(
        'alter table public.welcome_desk_checklist_items drop constraint %I',
        v_constraint.conname
      );
    end loop;

    execute $ddl$
      alter table public.welcome_desk_checklist_items
        add constraint welcome_desk_checklist_items_step_key_check_v2
        check (step_key in (
          'anmeldung', 'arbeitserlaubnis', 'steuer_id', 'sv_nummer',
          'krankenkasse', 'bankkonto', 'kindergeld'
        ))
    $ddl$;
  end if;

  if to_regclass('public.welcome_desk_notifications') is not null then
    for v_constraint in
      select conname
      from pg_constraint
      where conrelid = to_regclass('public.welcome_desk_notifications')
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%kind%'
        and pg_get_constraintdef(oid) like '%review_requested%'
        and pg_get_constraintdef(oid) like '%onboarding_status%'
    loop
      execute format(
        'alter table public.welcome_desk_notifications drop constraint %I',
        v_constraint.conname
      );
    end loop;

    execute $ddl$
      alter table public.welcome_desk_notifications
        add constraint welcome_desk_notifications_kind_check_v2
        check (kind in (
          'review_requested', 'review_decided', 'document_status',
          'onboarding_status', 'checklist_reminder', 'deadline_reminder'
        ))
    $ddl$;
  end if;
end;
$$;
