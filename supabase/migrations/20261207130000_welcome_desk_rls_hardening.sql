-- Welcome Desk DB-side guards for the WD-04 review findings.
--
-- The API already enforces these rules, but RLS alone does not: the checklist
-- UPDATE policy re-evaluates the *new* row, so a member of two organizations
-- could move a row across cases; the messages INSERT policy checks the sender
-- role but not the pulse tag; and Art. 9 consent lives only in the API. These
-- triggers make the database reject the same writes a direct client could send.
--
-- Additive only: no table, column or policy is dropped or rewritten.

-- 1. Checklist identity is immutable, and Krankenkasse cannot advance without
--    a stored Art. 9 consent fact. The consent read must bypass `extracted_facts`
--    RLS because another manager in the same organization is allowed to update
--    the case but is not the fact owner.
create or replace function private.welcome_desk_checklist_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.case_id is distinct from old.case_id
       or new.owner_id is distinct from old.owner_id
       or new.step_key is distinct from old.step_key then
      raise exception 'Welcome Desk checklist identity is immutable'
        using errcode = '42501';
    end if;
  end if;

  if new.step_key = 'krankenkasse' and new.status in ('done', 'in_progress') then
    if not exists (
      select 1
      from public.extracted_facts fact
      where fact.case_id = new.case_id
        and fact.owner_id = new.owner_id
        and fact.key = 'welcome_desk_art9_consent'
    ) then
      raise exception 'Art. 9 consent is required before the Krankenkasse step advances'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.welcome_desk_checklist_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_checklist_guard on public.welcome_desk_checklist_items;
create trigger welcome_desk_checklist_guard
  before insert or update
  on public.welcome_desk_checklist_items
  for each row execute function private.welcome_desk_checklist_guard();

-- 2. A manager message must not carry a worker pulse tag. The API refuses it;
--    without this trigger a direct owner/org insert could write a worker pulse
--    as a manager, or rewrite an existing message into one.
create or replace function private.welcome_desk_message_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.sender_role = 'manager' and new.status_tag is not null then
    raise exception 'Manager messages cannot carry a worker pulse tag'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_message_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_message_guard on public.welcome_desk_site_messages;
create trigger welcome_desk_message_guard
  before insert or update of sender_role, status_tag
  on public.welcome_desk_site_messages
  for each row execute function private.welcome_desk_message_guard();
