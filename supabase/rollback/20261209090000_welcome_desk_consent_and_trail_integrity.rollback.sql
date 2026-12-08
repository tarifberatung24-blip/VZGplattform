-- Rollback for 20261209090000_welcome_desk_consent_and_trail_integrity.sql.
-- Restores the previous (weaker) insert policy and drops the two guards.
-- No data is touched. Drops the two new RPCs (first organization, worker consent).
-- WARNING: after this rollback the Art. 9 consent guard is gone, so any writer can
-- record consent again.
drop function if exists public.welcome_desk_create_first_organization(text);
drop function if exists public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text);
drop trigger if exists welcome_desk_art9_consent_fact_guard on public.extracted_facts;
drop function if exists private.welcome_desk_art9_consent_fact_guard();
drop trigger if exists welcome_desk_candidate_agent_event_actor_guard
  on public.welcome_desk_candidate_agent_events;
drop function if exists private.welcome_desk_candidate_agent_event_actor_guard();
drop policy if exists welcome_desk_candidate_agent_events_org_insert
  on public.welcome_desk_candidate_agent_events;
create policy welcome_desk_candidate_agent_events_org_insert
  on public.welcome_desk_candidate_agent_events
  for insert to authenticated
  with check (
    private.has_org_role(organization_id, array['owner','admin'])
    and (actor_id is null or actor_id = (select auth.uid()))
  );
