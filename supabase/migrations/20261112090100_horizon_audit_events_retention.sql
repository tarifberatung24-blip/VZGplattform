-- HORIZON audit trail: survive user/case deletion, pseudonymize, append-only.
--
-- Before this migration `public.audit_events` was deleted together with the
-- user (`actor_id ... on delete cascade`) and with the case
-- (`(case_id, actor_id) ... on delete cascade`), so deleting an account erased
-- the accountability record of everything done on it.
--
-- After it:
--   * `case_ref` keeps the original case id on every event (backfilled for
--     existing rows, set by trigger on insert, never changed). It has no FK,
--     so it survives the case.
--   * deleting the case sets `case_id` to NULL (`on delete set null (case_id)`,
--     PostgreSQL 15+); deleting the auth user sets `actor_id` to NULL and stores
--     a random pseudonym (`deleted-user-<32 hex>`) in `actor_pseudonym`. The
--     pseudonym is generated per deleted user, is not derived from the user id
--     or e-mail, and is not stored anywhere else, so it cannot be reversed.
--   * events are append-only: UPDATE is rejected except for exactly those
--     FK-driven nulling transitions; DELETE and TRUNCATE are rejected unless
--     the transaction sets the explicit retention flag
--     `set local horizon.audit_retention_purge = 'on'` (retention job only;
--     `authenticated` has no DELETE grant at all).
--   * `organization_id` is copied from the case at insert, so organization
--     owners/admins can read the audit trail of cases shared with them.
--
-- Requires 20261112090000_horizon_organizations_rls.sql. Idempotent.

alter table public.audit_events add column if not exists case_ref uuid;
alter table public.audit_events add column if not exists actor_pseudonym text;
alter table public.audit_events add column if not exists organization_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'audit_events_actor_pseudonym_format') then
    alter table public.audit_events
      add constraint audit_events_actor_pseudonym_format
      check (actor_pseudonym is null or actor_pseudonym ~ '^deleted-user-[0-9a-f]{32}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'audit_events_actor_present') then
    alter table public.audit_events
      add constraint audit_events_actor_present
      check (actor_id is not null or actor_pseudonym is not null);
  end if;
end;
$$;

create index if not exists audit_events_case_ref_idx on public.audit_events(case_ref);
create index if not exists audit_events_organization_idx
  on public.audit_events(organization_id) where organization_id is not null;

-- Backfill before the append-only trigger exists. On a re-run nothing matches,
-- so no row trigger fires.
update public.audit_events set case_ref = case_id
where case_ref is null and case_id is not null;

-- ---------------------------------------------------------------------------
-- Replace every cascading FK (there are two identical case FKs on a fresh
-- database: the baseline's unnamed one and the reconcile migration's named
-- one) with SET NULL variants.
-- ---------------------------------------------------------------------------
do $$
declare
  fk record;
begin
  for fk in
    select conname from pg_constraint
    where conrelid = 'public.audit_events'::regclass
      and contype = 'f'
      and confrelid in ('auth.users'::regclass, 'public.cases'::regclass)
  loop
    execute format('alter table public.audit_events drop constraint %I', fk.conname);
  end loop;
end;
$$;

alter table public.audit_events alter column actor_id drop not null;

alter table public.audit_events
  add constraint audit_events_actor_fk
  foreign key (actor_id) references auth.users(id) on delete set null;

-- Plain case FK: clears case_id even after actor_id was nulled (the compound
-- FK below is MATCH SIMPLE and no longer matches once actor_id is NULL, which
-- happens when the user is deleted together with their cases).
alter table public.audit_events
  add constraint audit_events_case_fk
  foreign key (case_id) references public.cases(id) on delete set null;

-- Compound FK: still makes forging an event onto another user's case
-- impossible at insert time.
alter table public.audit_events
  add constraint audit_events_case_owner_fk
  foreign key (case_id, actor_id) references public.cases(id, owner_id)
  on delete set null (case_id);

-- ---------------------------------------------------------------------------
-- triggers
-- ---------------------------------------------------------------------------
create or replace function private.audit_events_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.case_ref := new.case_id;
  new.actor_pseudonym := null;
  new.organization_id := null;
  if new.case_id is not null then
    select c.organization_id into new.organization_id
    from public.cases c where c.id = new.case_id;
  end if;
  return new;
end;
$$;

create or replace function private.audit_events_append_only()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  mutable_keys text[] := array['case_id', 'actor_id', 'actor_pseudonym'];
begin
  if tg_op in ('DELETE', 'TRUNCATE') then
    if coalesce(current_setting('horizon.audit_retention_purge', true), '') = 'on' then
      return case when tg_op = 'DELETE' then old else null end;
    end if;
    raise exception 'audit_events is append-only; % requires the retention flag', tg_op
      using errcode = '42501';
  end if;

  -- UPDATE: only the FK-driven anonymization transitions are allowed.
  if (to_jsonb(new) - mutable_keys) is distinct from (to_jsonb(old) - mutable_keys) then
    raise exception 'audit_events is append-only' using errcode = '42501';
  end if;
  if new.case_id is distinct from old.case_id and new.case_id is not null then
    raise exception 'audit_events.case_id may only be cleared' using errcode = '42501';
  end if;
  if new.actor_id is distinct from old.actor_id and new.actor_id is not null then
    raise exception 'audit_events.actor_id may only be cleared' using errcode = '42501';
  end if;
  if new.actor_pseudonym is distinct from old.actor_pseudonym
     and (old.actor_pseudonym is not null or old.actor_id is null) then
    raise exception 'audit_events.actor_pseudonym is write-once' using errcode = '42501';
  end if;
  -- Fallback when the auth.users trigger did not run first.
  if new.actor_id is null and new.actor_pseudonym is null then
    new.actor_pseudonym := 'deleted-user-' || replace(gen_random_uuid()::text, '-', '');
  end if;
  return new;
end;
$$;

-- One random pseudonym per deleted user, written before the FK nulls actor_id.
create or replace function private.pseudonymize_audit_actor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pseudonym text := 'deleted-user-' || replace(gen_random_uuid()::text, '-', '');
begin
  update public.audit_events
  set actor_pseudonym = v_pseudonym
  where actor_id = old.id and actor_pseudonym is null;
  return old;
end;
$$;

revoke all on function private.audit_events_before_insert() from public, anon, authenticated;
revoke all on function private.audit_events_append_only() from public, anon, authenticated;
revoke all on function private.pseudonymize_audit_actor() from public, anon, authenticated;

create or replace trigger audit_events_set_refs
  before insert on public.audit_events
  for each row execute function private.audit_events_before_insert();

create or replace trigger audit_events_append_only
  before update or delete on public.audit_events
  for each row execute function private.audit_events_append_only();

create or replace trigger audit_events_no_truncate
  before truncate on public.audit_events
  for each statement execute function private.audit_events_append_only();

create or replace trigger auth_users_pseudonymize_audit
  before delete on auth.users
  for each row execute function private.pseudonymize_audit_actor();

-- ---------------------------------------------------------------------------
-- grants and policies
-- ---------------------------------------------------------------------------
-- No UPDATE/DELETE for clients; the INSERT grant (actor_id, case_id, action,
-- metadata, idempotency_key) is unchanged and the new columns are trigger-set.
revoke update, delete, truncate on public.audit_events from anon, authenticated;

drop policy if exists audit_events_read_org on public.audit_events;
create policy audit_events_read_org on public.audit_events
  for select to authenticated
  using (
    organization_id is not null
    and private.has_org_role(organization_id, array['owner','admin'])
  );
