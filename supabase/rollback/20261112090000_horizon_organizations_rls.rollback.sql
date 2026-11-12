-- ROLLBACK for 20261112090000_horizon_organizations_rls.sql.
-- Apply AFTER 20261112090100_horizon_audit_events_retention.rollback.sql.
-- Manual, reviewed use only (never part of the migration chain). Run with
-- `psql -v ON_ERROR_STOP=1 --single-transaction -f <this file>`.
--
-- Stops if any case has been shared with an organization, because dropping
-- organization_id would silently turn employer-visible cases back into
-- private ones and lose that consent record.

do $$
begin
  if exists (select 1 from public.cases where organization_id is not null) then
    raise exception 'ROLLBACK_BLOCKED: % cases are shared with an organization',
      (select count(*) from public.cases where organization_id is not null);
  end if;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['source_documents','document_pages','document_translations',
                           'case_messages','extracted_facts','correspondence_drafts',
                           'approvals','tasks']
  loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', t || '_read_org', t);
    execute format('drop trigger if exists %I on public.%I', t || '_inherit_organization', t);
    execute format('drop index if exists public.%I', t || '_organization_idx');
    execute format('alter table public.%I drop column if exists organization_id', t);
  end loop;
end;
$$;
drop function if exists private.inherit_case_organization();

drop trigger if exists cases_organization_immutable on public.cases;
drop function if exists private.reject_case_organization_change();
drop policy if exists cases_read_org on public.cases;
drop policy if exists cases_insert_org_membership on public.cases;
drop index if exists public.cases_organization_idx;
alter table public.cases drop column if exists organization_id;

drop function if exists public.create_organization(text);
drop table if exists public.organization_members;
drop table if exists public.organizations;
drop function if exists private.guard_last_org_owner();
drop function if exists private.org_shared_visible(uuid, uuid);
drop function if exists private.is_org_member(uuid);
drop function if exists private.has_org_role(uuid, text[]);

-- Only drop the schema when nothing else has been placed in it.
do $$
begin
  if to_regnamespace('private') is not null
     and not exists (select 1 from pg_proc where pronamespace = 'private'::regnamespace)
     and not exists (select 1 from pg_class where relnamespace = 'private'::regnamespace)
     and not exists (select 1 from pg_type where typnamespace = 'private'::regnamespace) then
    drop schema if exists private;
  end if;
end;
$$;
