-- Welcome Desk agency tenancy and role-based access.
-- Existing rows remain private unless their canonical linked case already has
-- an organization. No company/site text is used to infer a tenant.

alter table public.welcome_desk_hiring_candidates
  add column if not exists organization_id uuid
  references public.organizations(id) on delete restrict;

create index if not exists welcome_desk_hiring_org_stage_idx
  on public.welcome_desk_hiring_candidates(organization_id, stage, created_at desc)
  where organization_id is not null;

-- A candidate and its onboarding case can now be owned by different agency
-- members, while the case must still belong to the same organization.
alter table public.welcome_desk_hiring_candidates
  drop constraint if exists welcome_desk_hiring_candidates_case_owner_fk;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.welcome_desk_hiring_candidates'::regclass
      and conname = 'welcome_desk_hiring_candidates_case_fk'
  ) then
    alter table public.welcome_desk_hiring_candidates
      add constraint welcome_desk_hiring_candidates_case_fk
      foreign key (onboarding_case_id) references public.cases(id) on delete set null;
  end if;
end;
$$;

-- A candidate's tenant may be derived only from its existing onboarding case.
update public.welcome_desk_hiring_candidates candidate
set organization_id = onboarding_case.organization_id
from public.cases onboarding_case
where candidate.onboarding_case_id = onboarding_case.id
  and candidate.organization_id is null
  and onboarding_case.organization_id is not null;

create or replace function public.welcome_desk_checklist_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create or replace function private.welcome_desk_candidate_case_matches_org()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  linked_case record;
begin
  if tg_op = 'UPDATE' then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Welcome Desk candidate owner is immutable'
        using errcode = '42501';
    end if;
    if old.organization_id is not null
       and new.organization_id is distinct from old.organization_id then
      raise exception 'Welcome Desk candidate organization is immutable once assigned'
        using errcode = '42501';
    end if;
  end if;

  if new.onboarding_case_id is null then
    return new;
  end if;

  select c.owner_id, c.organization_id, c.title, c.horizon_module
  into linked_case
  from public.cases c
  where c.id = new.onboarding_case_id;

  if not found
     or linked_case.organization_id is distinct from new.organization_id
     or linked_case.horizon_module is distinct from 'unterlagen_erklaeren'
     or linked_case.title not like 'Welcome Desk ·%' then
    raise exception 'Welcome Desk candidate must link to a case in the same organization'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_candidate_case_matches_org() from public, anon, authenticated;

drop trigger if exists welcome_desk_candidate_case_matches_org
  on public.welcome_desk_hiring_candidates;
create trigger welcome_desk_candidate_case_matches_org
  before insert or update of onboarding_case_id, owner_id, organization_id
  on public.welcome_desk_hiring_candidates
  for each row execute function private.welcome_desk_candidate_case_matches_org();

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_checklist_items'
      and policyname = 'welcome_desk_checklist_org_read'
  ) then
    create policy welcome_desk_checklist_org_read
      on public.welcome_desk_checklist_items
      for select to authenticated
      using (
        exists (
          select 1 from public.cases c
          where c.id = welcome_desk_checklist_items.case_id
            and c.owner_id = welcome_desk_checklist_items.owner_id
            and c.horizon_module = 'unterlagen_erklaeren'
            and c.title like 'Welcome Desk ·%'
            and private.org_shared_visible(c.organization_id, c.owner_id)
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_checklist_items'
      and policyname = 'welcome_desk_checklist_org_update'
  ) then
    create policy welcome_desk_checklist_org_update
      on public.welcome_desk_checklist_items
      for update to authenticated
      using (
        exists (
          select 1 from public.cases c
          where c.id = welcome_desk_checklist_items.case_id
            and c.owner_id = welcome_desk_checklist_items.owner_id
            and c.horizon_module = 'unterlagen_erklaeren'
            and c.title like 'Welcome Desk ·%'
            and private.org_shared_visible(c.organization_id, c.owner_id)
        )
      )
      with check (
        exists (
          select 1 from public.cases c
          where c.id = welcome_desk_checklist_items.case_id
            and c.owner_id = welcome_desk_checklist_items.owner_id
            and c.horizon_module = 'unterlagen_erklaeren'
            and c.title like 'Welcome Desk ·%'
            and private.org_shared_visible(c.organization_id, c.owner_id)
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_site_messages'
      and policyname = 'welcome_desk_site_messages_org_read'
  ) then
    create policy welcome_desk_site_messages_org_read
      on public.welcome_desk_site_messages
      for select to authenticated
      using (
        exists (
          select 1 from public.cases c
          where c.id = welcome_desk_site_messages.case_id
            and c.owner_id = welcome_desk_site_messages.owner_id
            and c.horizon_module = 'unterlagen_erklaeren'
            and c.title like 'Welcome Desk ·%'
            and private.org_shared_visible(c.organization_id, c.owner_id)
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_site_messages'
      and policyname = 'welcome_desk_site_messages_org_insert'
  ) then
    create policy welcome_desk_site_messages_org_insert
      on public.welcome_desk_site_messages
      for insert to authenticated
      with check (
        sender_role = 'manager'
        and exists (
          select 1 from public.cases c
          where c.id = welcome_desk_site_messages.case_id
            and c.owner_id = welcome_desk_site_messages.owner_id
            and c.horizon_module = 'unterlagen_erklaeren'
            and c.title like 'Welcome Desk ·%'
            and private.org_shared_visible(c.organization_id, c.owner_id)
        )
      );
  end if;

  -- Replace the legacy owner-all policy: private legacy candidates remain
  -- visible to their owner, while new/shared records require org authority.
  drop policy if exists welcome_desk_hiring_candidates_owner_all
    on public.welcome_desk_hiring_candidates;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_hiring_candidates'
      and policyname = 'welcome_desk_hiring_candidates_private_read'
  ) then
    create policy welcome_desk_hiring_candidates_private_read
      on public.welcome_desk_hiring_candidates
      for select to authenticated
      using (
        owner_id = (select auth.uid())
        and organization_id is null
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_hiring_candidates'
      and policyname = 'welcome_desk_hiring_candidates_org_read'
  ) then
    create policy welcome_desk_hiring_candidates_org_read
      on public.welcome_desk_hiring_candidates
      for select to authenticated
      using (private.has_org_role(organization_id, array['owner','admin']));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_hiring_candidates'
      and policyname = 'welcome_desk_hiring_candidates_org_insert'
  ) then
    create policy welcome_desk_hiring_candidates_org_insert
      on public.welcome_desk_hiring_candidates
      for insert to authenticated
      with check (
        owner_id = (select auth.uid())
        and private.has_org_role(organization_id, array['owner','admin'])
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_hiring_candidates'
      and policyname = 'welcome_desk_hiring_candidates_private_update'
  ) then
    create policy welcome_desk_hiring_candidates_private_update
      on public.welcome_desk_hiring_candidates
      for update to authenticated
      using (
        owner_id = (select auth.uid())
        and organization_id is null
      )
      with check (
        owner_id = (select auth.uid())
        and organization_id is null
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_hiring_candidates'
      and policyname = 'welcome_desk_hiring_candidates_org_update'
  ) then
    create policy welcome_desk_hiring_candidates_org_update
      on public.welcome_desk_hiring_candidates
      for update to authenticated
      using (private.has_org_role(organization_id, array['owner','admin']))
      with check (private.has_org_role(organization_id, array['owner','admin']));
  end if;
end;
$$;
