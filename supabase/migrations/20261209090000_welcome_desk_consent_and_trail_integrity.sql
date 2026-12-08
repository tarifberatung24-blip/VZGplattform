-- EU-Workforce Welcome Desk: integrity of the Art. 9 consent record and of the
-- Decision Trail (independent audit findings H3 and M1).
--
-- Additive and idempotent: two triggers, one function each, and one policy that
-- is dropped and recreated with a stricter check. No table, column, grant or row
-- is changed. Existing rows are left as they are.
--
-- H3. The worker's Art. 9 consent is an `extracted_facts` row with key
--     'welcome_desk_art9_consent'. Every service-role write path (the invite
--     route, but also the employer/staff confirmFacts path, which uses the admin
--     client) runs as the same database role, so a role check cannot tell them
--     apart. The guard therefore does NOT trust the role. It accepts a consent
--     row only when the worker-origin marker is set transaction-locally, and the
--     only writer of that marker is public.welcome_desk_record_worker_art9_consent,
--     which is executable by service_role only and is called only by the worker
--     invite/token upload route. Direct inserts, updates and deletes of the key
--     are refused for every role except the database owner (migrations, and
--     cascades from deleting a case or document, which run at trigger depth > 1).
--
--     Existing consent rows are left as they are; the guard only checks writes.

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
    -- The database owner (migrations, maintenance) is not restricted.
    if not exists (
      select 1 from pg_catalog.pg_roles r
      where r.rolname = current_user and r.rolsuper
    ) and not pg_catalog.pg_has_role(current_user, (
      select c.relowner from pg_catalog.pg_class c where c.oid = tg_relid
    ), 'USAGE') then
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

drop trigger if exists welcome_desk_art9_consent_fact_guard on public.extracted_facts;
create trigger welcome_desk_art9_consent_fact_guard
  before insert or update or delete on public.extracted_facts
  for each row execute function private.welcome_desk_art9_consent_fact_guard();

-- The only writer of the worker-origin marker. Sets it transaction-locally, so it
-- disappears at commit/rollback and cannot leak to the next pooled request.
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
  if not exists (
    select 1 from public.cases c
    where c.id = p_case_id and c.owner_id = p_owner_id
  ) then
    raise exception 'Welcome Desk case not found for consent' using errcode = '23503';
  end if;
  perform set_config('welcome_desk.art9_worker_origin', 'worker_invite', true);
  insert into public.extracted_facts (owner_id, case_id, key, value, source_type, critical, evidence)
  values (p_owner_id, p_case_id, 'welcome_desk_art9_consent', p_value, 'user', false, p_evidence)
  returning id into v_id;
  perform set_config('welcome_desk.art9_worker_origin', '', true);
  return v_id;
end;
$$;

revoke all on function public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text) to service_role;

-- Race-free first organization (Devin review on PR #276).
-- Two concurrent requests from the same user are serialized by a transaction
-- advisory lock keyed on the user; the membership is re-checked inside the lock.
-- Returns the organization id and whether this call created it. The generic
-- public.create_organization is unchanged.
create or replace function public.welcome_desk_create_first_organization(p_name text)
returns table (organization_id uuid, created boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_existing uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'welcome_desk_create_first_organization requires an authenticated user' using errcode = '42501';
  end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 200 then
    raise exception 'organization name must be 1 to 200 characters' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_uid::text));

  select m.organization_id into v_existing
  from public.organization_members m
  where m.user_id = v_uid
    and m.role in ('owner', 'admin', 'member')
  order by m.organization_id
  limit 1;
  if v_existing is not null then
    return query select v_existing, false;
    return;
  end if;

  insert into public.organizations (name, created_by) values (btrim(p_name), v_uid) returning id into v_id;
  insert into public.organization_members (organization_id, user_id, role) values (v_id, v_uid, 'owner');
  return query select v_id, true;
end;
$$;

revoke all on function public.welcome_desk_create_first_organization(text) from public, anon;
grant execute on function public.welcome_desk_create_first_organization(text) to authenticated, service_role;

create or replace function private.welcome_desk_candidate_agent_event_actor_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if v_uid is null then
    raise exception 'Decision Trail entries require an authenticated actor'
      using errcode = '42501';
  end if;
  if new.actor_id is null then
    new.actor_id := v_uid;
  elsif new.actor_id is distinct from v_uid then
    raise exception 'Decision Trail actor must be the signed-in user'
      using errcode = '42501';
  end if;
  if new.approval is not null
     and jsonb_typeof(new.approval) = 'object'
     and new.approval ? 'approved_by'
     and (new.approval ->> 'approved_by') is distinct from v_uid::text then
    raise exception 'Decision Trail approval must name the signed-in user'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_candidate_agent_event_actor_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_candidate_agent_event_actor_guard
  on public.welcome_desk_candidate_agent_events;
create trigger welcome_desk_candidate_agent_event_actor_guard
  before insert on public.welcome_desk_candidate_agent_events
  for each row execute function private.welcome_desk_candidate_agent_event_actor_guard();

drop policy if exists welcome_desk_candidate_agent_events_org_insert
  on public.welcome_desk_candidate_agent_events;
create policy welcome_desk_candidate_agent_events_org_insert
  on public.welcome_desk_candidate_agent_events
  for insert to authenticated
  with check (
    private.has_org_role(organization_id, array['owner','admin'])
    and actor_id = (select auth.uid())
  );
