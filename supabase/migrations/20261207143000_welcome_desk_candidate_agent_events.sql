-- Wave 2 / WD-06: tenant-scoped candidate agent events with human-approval gates.
-- No automatic rejection, ranking/scoring gate, or automatic stage advancement.

create table if not exists public.welcome_desk_candidate_agent_events (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.welcome_desk_hiring_candidates(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in (
    'document_uploaded',
    'document_verified',
    'review_requested',
    'review_approved',
    'review_rejected'
  )),
  idempotency_key text not null check (char_length(idempotency_key) between 1 and 200),
  source text not null check (char_length(source) between 1 and 200),
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  evidence jsonb not null default '{}'::jsonb,
  action jsonb not null default '{}'::jsonb,
  approval jsonb,
  outcome jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists welcome_desk_candidate_agent_events_idem_idx
  on public.welcome_desk_candidate_agent_events(candidate_id, idempotency_key);
create index if not exists welcome_desk_candidate_agent_events_candidate_idx
  on public.welcome_desk_candidate_agent_events(candidate_id, created_at desc);
create index if not exists welcome_desk_candidate_agent_events_org_idx
  on public.welcome_desk_candidate_agent_events(organization_id, event_type, created_at desc);

create or replace function private.welcome_desk_candidate_agent_event_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  candidate record;
begin
  select c.organization_id
  into candidate
  from public.welcome_desk_hiring_candidates c
  where c.id = new.candidate_id;
  if not found or candidate.organization_id is distinct from new.organization_id then
    raise exception 'Candidate event tenant mismatch'
      using errcode = '23514';
  end if;
  if new.event_type in ('review_approved','review_rejected') and new.approval is null then
    raise exception 'Approval decision requires approval payload'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_candidate_agent_event_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_candidate_agent_event_guard
  on public.welcome_desk_candidate_agent_events;
create trigger welcome_desk_candidate_agent_event_guard
  before insert or update of candidate_id, organization_id, event_type, approval
  on public.welcome_desk_candidate_agent_events
  for each row execute function private.welcome_desk_candidate_agent_event_guard();

alter table public.welcome_desk_candidate_agent_events enable row level security;
revoke all on public.welcome_desk_candidate_agent_events from anon, authenticated;
grant select, insert on public.welcome_desk_candidate_agent_events to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public'
      and tablename='welcome_desk_candidate_agent_events'
      and policyname='welcome_desk_candidate_agent_events_org_read'
  ) then
    create policy welcome_desk_candidate_agent_events_org_read
      on public.welcome_desk_candidate_agent_events
      for select to authenticated
      using (private.has_org_role(organization_id, array['owner','admin']));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname='public'
      and tablename='welcome_desk_candidate_agent_events'
      and policyname='welcome_desk_candidate_agent_events_org_insert'
  ) then
    create policy welcome_desk_candidate_agent_events_org_insert
      on public.welcome_desk_candidate_agent_events
      for insert to authenticated
      with check (
        private.has_org_role(organization_id, array['owner','admin'])
        and (actor_id is null or actor_id = (select auth.uid()))
      );
  end if;
end;
$$;
