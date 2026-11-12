-- ROLLBACK for 20261112090100_horizon_audit_events_retention.sql.
-- Apply BEFORE 20261112090000_horizon_organizations_rls.rollback.sql.
-- Manual, reviewed use only (never part of the migration chain). Run with
-- `psql -v ON_ERROR_STOP=1 --single-transaction -f <this file>`.
--
-- Restores the pre-migration shape: actor_id NOT NULL with cascading FKs.
-- If any event has already been pseudonymized (actor_id IS NULL) the rollback
-- stops instead of silently deleting audit history: those rows must be
-- exported and handled by an explicit, approved retention decision first.

do $$
begin
  if exists (select 1 from public.audit_events where actor_id is null) then
    raise exception 'ROLLBACK_BLOCKED: % pseudonymized audit events exist; export and resolve them first',
      (select count(*) from public.audit_events where actor_id is null);
  end if;
end;
$$;

drop policy if exists audit_events_read_org on public.audit_events;

drop trigger if exists auth_users_pseudonymize_audit on auth.users;
drop trigger if exists audit_events_no_truncate on public.audit_events;
drop trigger if exists audit_events_append_only on public.audit_events;
drop trigger if exists audit_events_set_refs on public.audit_events;
drop function if exists private.pseudonymize_audit_actor();
drop function if exists private.audit_events_append_only();
drop function if exists private.audit_events_before_insert();

alter table public.audit_events drop constraint if exists audit_events_case_owner_fk;
alter table public.audit_events drop constraint if exists audit_events_case_fk;
alter table public.audit_events drop constraint if exists audit_events_actor_fk;
alter table public.audit_events drop constraint if exists audit_events_actor_present;
alter table public.audit_events drop constraint if exists audit_events_actor_pseudonym_format;

-- Events whose case was deleted after the migration kept case_id NULL; the
-- original cascading FK accepts NULL, so they stay (as case-less events).
alter table public.audit_events alter column actor_id set not null;
alter table public.audit_events
  add constraint audit_events_actor_id_fkey
  foreign key (actor_id) references auth.users(id) on delete cascade;
alter table public.audit_events
  add constraint audit_events_case_owner_fk
  foreign key (case_id, actor_id) references public.cases(id, owner_id) on delete cascade;

drop index if exists public.audit_events_organization_idx;
drop index if exists public.audit_events_case_ref_idx;
alter table public.audit_events drop column if exists organization_id;
alter table public.audit_events drop column if exists actor_pseudonym;
alter table public.audit_events drop column if exists case_ref;

-- Restore the pre-migration client privileges exactly (select + column insert).
grant insert (actor_id, case_id, action, metadata, idempotency_key)
  on public.audit_events to authenticated;
