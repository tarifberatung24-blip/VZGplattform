-- Rollback only the RPC added by 20261212090000_welcome_desk_hardening_v2.
-- Restore the previously deployed Art. 9 guard without dropping its trigger.

drop function if exists public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text);

create or replace function private.welcome_desk_art9_consent_fact_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and ((tg_op in ('INSERT', 'UPDATE') and new.key = 'welcome_desk_art9_consent')
       or (tg_op in ('UPDATE', 'DELETE') and old.key = 'welcome_desk_art9_consent')) then
    raise exception 'Welcome Desk Art. 9 consent is recorded by the worker invite path only'
      using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.welcome_desk_art9_consent_fact_guard() from public, anon, authenticated;
