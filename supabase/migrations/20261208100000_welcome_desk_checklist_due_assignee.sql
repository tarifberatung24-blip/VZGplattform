-- EU-Workforce Welcome Desk: per-step due date and responsible person.
--
-- Additive and idempotent. Two nullable columns on the existing checklist table;
-- no new table, no change to existing rows, policies or grants. Existing RLS
-- (owner + organization-shared update policies) already covers the new columns.
--
-- Integrity rule enforced in the database, not only in the API: an assignee must
-- be staff (owner/admin/member) of the case's organization. For a private case
-- without an organization, only the case owner may be assigned. Workers can
-- never be assignees. Leaving the organization does not rewrite history; the
-- API simply stops offering that person.
--
-- Code that reads these columns degrades to the previous behaviour when they are
-- absent (PostgREST 42703 / PGRST204), so merging the code first is safe.

alter table public.welcome_desk_checklist_items
  add column if not exists due_date date,
  add column if not exists assignee_id uuid references auth.users(id) on delete set null;

create index if not exists welcome_desk_checklist_assignee_idx
  on public.welcome_desk_checklist_items(assignee_id)
  where assignee_id is not null;

create index if not exists welcome_desk_checklist_due_idx
  on public.welcome_desk_checklist_items(due_date)
  where due_date is not null;

create or replace function private.welcome_desk_checklist_assignee_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_owner uuid;
begin
  if new.assignee_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.assignee_id is not distinct from old.assignee_id then
    return new;
  end if;

  select c.organization_id, c.owner_id into v_org, v_owner
  from public.cases c
  where c.id = new.case_id;

  if v_org is null then
    if new.assignee_id is distinct from v_owner then
      raise exception 'Welcome Desk assignee must be the case owner for a private case'
        using errcode = '23514';
    end if;
    return new;
  end if;

  if not exists (
    select 1 from public.organization_members m
    where m.organization_id = v_org
      and m.user_id = new.assignee_id
      and m.role in ('owner', 'admin', 'member')
  ) then
    raise exception 'Welcome Desk assignee must be staff of the case organization'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_checklist_assignee_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_checklist_assignee_guard on public.welcome_desk_checklist_items;
create trigger welcome_desk_checklist_assignee_guard
  before insert or update of assignee_id on public.welcome_desk_checklist_items
  for each row execute function private.welcome_desk_checklist_assignee_guard();
