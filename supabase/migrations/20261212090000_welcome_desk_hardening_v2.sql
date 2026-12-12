-- Welcome Desk hardening v2: only the worker invite RPC may write the Art. 9
-- consent fact. Existing data and the applied 20261209090000 migration remain
-- untouched.

create or replace function private.welcome_desk_art9_consent_fact_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_touches boolean;
begin
  v_touches := (tg_op in ('INSERT', 'UPDATE') and new.key = 'welcome_desk_art9_consent')
            or (tg_op in ('UPDATE', 'DELETE') and old.key = 'welcome_desk_art9_consent');
  if v_touches and pg_trigger_depth() <= 1 then
    if not exists (
      select 1
      from pg_catalog.pg_roles r
      where r.rolname = current_user
        and r.rolsuper
    ) and not pg_catalog.pg_has_role(
      current_user,
      (select c.relowner from pg_catalog.pg_class c where c.oid = tg_relid),
      'USAGE'
    ) then
      if coalesce(current_setting('welcome_desk.art9_worker_origin', true), '') <> 'worker_invite' then
        raise exception 'Welcome Desk Art. 9 consent is recorded by the worker invite path only'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.welcome_desk_art9_consent_fact_guard() from public, anon, authenticated;

create or replace function public.welcome_desk_record_worker_art9_consent(
  p_owner_id uuid,
  p_case_id uuid,
  p_value text,
  p_evidence text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if coalesce((select auth.jwt() ->> 'role'), '') <> 'service_role' then
    raise exception 'worker invite consent requires service role'
      using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.cases c
    where c.id = p_case_id
      and c.owner_id = p_owner_id
  ) then
    raise exception 'Welcome Desk case not found for consent'
      using errcode = '23503';
  end if;

  perform set_config('welcome_desk.art9_worker_origin', 'worker_invite', true);
  insert into public.extracted_facts (owner_id, case_id, key, value, source_type, critical, evidence)
  values (p_owner_id, p_case_id, 'welcome_desk_art9_consent', p_value, 'user', false, p_evidence)
  returning id into v_id;
  perform set_config('welcome_desk.art9_worker_origin', '', true);
  return v_id;
end;
$$;

revoke all on function public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text)
  to service_role;
