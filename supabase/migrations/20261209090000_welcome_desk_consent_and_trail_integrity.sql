-- EU-Workforce Welcome Desk: integrity of the Art. 9 consent record and of the
-- Decision Trail (independent audit findings H3 and M1).
--
-- Additive and idempotent: two triggers, one function each, and one policy that
-- is dropped and recreated with a stricter check. No table, column, grant or row
-- is changed. Existing rows are left as they are.
--
-- H3. The worker's Art. 9 consent is an `extracted_facts` row with key
--     'welcome_desk_art9_consent', written by the invite route with the service
--     role. The case owner (HR) may write facts on their own case through the
--     Data API, so HR could forge the worker's consent. Session roles (`anon`,
--     `authenticated`) are now refused for that one key; the service role and
--     migrations pass. SECURITY INVOKER on purpose: `current_user` must be the
--     caller's role. Same pattern as the payroll handoff guard.
--
-- M1. An owner or admin could insert a Decision Trail entry with a null actor
--     and an `approval.approved_by` naming someone else. For session roles the
--     actor is now forced to `auth.uid()` (a null actor is filled in, a foreign
--     actor is refused) and `approval.approved_by`, when present, must be the
--     caller. The insert policy no longer accepts a null actor. The server
--     (service role) writes the verified user id itself and is unaffected.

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

drop trigger if exists welcome_desk_art9_consent_fact_guard on public.extracted_facts;
create trigger welcome_desk_art9_consent_fact_guard
  before insert or update or delete on public.extracted_facts
  for each row execute function private.welcome_desk_art9_consent_fact_guard();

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
