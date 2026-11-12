-- HORIZON B2B foundation: organizations, membership roles, and opt-in
-- per-case organization sharing on the canonical case spine.
--
-- Design (see docs/ORGANIZATIONS_RLS_MIGRATION.md):
--   * `public.organizations` + `public.organization_members` with the roles
--     owner | admin | member | worker.
--   * `public.cases.organization_id` is NULL for every existing (B2C) row and
--     stays NULL unless the case owner opts in when the case is created. It is
--     immutable afterwards (no column UPDATE grant plus a trigger that also
--     binds service_role).
--   * The canonical child tables inherit `organization_id` from their case (or,
--     for approvals, from their draft) through a BEFORE INSERT trigger; a client
--     cannot choose it and nobody can change it.
--   * Organization staff (owner/admin/member) get READ access to shared cases
--     and their children only while the case owner is still a member of that
--     organization. Workers never see colleagues' cases. Private cases are never
--     visible to an organization. No write access is granted to organization
--     staff on another user's case.
--   * Policy helpers live in the non-exposed `private` schema, are SECURITY
--     DEFINER with an empty search_path, and are executable by `authenticated`
--     only.
--
-- Additive and idempotent: existing owner-scoped policies are not dropped or
-- weakened, no existing row is rewritten, and a second apply is a no-op.

-- ---------------------------------------------------------------------------
-- private schema for policy helpers (not exposed through the Data API)
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- organizations and memberships
-- ---------------------------------------------------------------------------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 200),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','member','worker')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index if not exists organizations_created_by_idx on public.organizations(created_by);
create index if not exists organization_members_user_idx on public.organization_members(user_id, organization_id);

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

revoke all on public.organizations from anon, authenticated;
revoke all on public.organization_members from anon, authenticated;
grant all on public.organizations to service_role;
grant all on public.organization_members to service_role;
grant select on public.organizations to authenticated;
grant update (name) on public.organizations to authenticated;
grant select, delete on public.organization_members to authenticated;
grant insert (organization_id, user_id, role) on public.organization_members to authenticated;
grant update (role) on public.organization_members to authenticated;

-- ---------------------------------------------------------------------------
-- policy helpers
-- ---------------------------------------------------------------------------
create or replace function private.has_org_role(p_organization_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_organization_id is not null
    and exists (
      select 1 from public.organization_members m
      where m.organization_id = p_organization_id
        and m.user_id = (select auth.uid())
        and m.role = any (p_roles)
    )
$$;

create or replace function private.is_org_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_org_role(p_organization_id, array['owner','admin','member','worker'])
$$;

-- Shared-row visibility: the caller holds one of the staff roles in the
-- organization AND the row owner is still a member of it. Leaving the
-- organization therefore ends the employer's view of the worker's cases.
create or replace function private.org_shared_visible(p_organization_id uuid, p_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_organization_id is not null
    and private.has_org_role(p_organization_id, array['owner','admin','member'])
    and exists (
      select 1 from public.organization_members m
      where m.organization_id = p_organization_id
        and m.user_id = p_owner_id
    )
$$;

revoke all on function private.has_org_role(uuid, text[]) from public, anon;
revoke all on function private.is_org_member(uuid) from public, anon;
revoke all on function private.org_shared_visible(uuid, uuid) from public, anon;
grant execute on function private.has_org_role(uuid, text[]) to authenticated, service_role;
grant execute on function private.is_org_member(uuid) to authenticated, service_role;
grant execute on function private.org_shared_visible(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- organization creation RPC: the caller becomes the first owner atomically
-- ---------------------------------------------------------------------------
create or replace function public.create_organization(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'create_organization requires an authenticated user' using errcode = '42501';
  end if;
  insert into public.organizations (name, created_by) values (p_name, v_uid) returning id into v_id;
  insert into public.organization_members (organization_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end;
$$;
revoke all on function public.create_organization(text) from public, anon;
grant execute on function public.create_organization(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- last-owner guard: an organization keeps at least one owner while it and the
-- owner's auth user exist (cascades from deleting either are allowed, so a
-- GDPR account deletion is never blocked)
-- ---------------------------------------------------------------------------
create or replace function private.guard_last_org_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'owner'
     and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from public.organizations o where o.id = old.organization_id)
     and exists (select 1 from auth.users u where u.id = old.user_id)
     and not exists (
       select 1 from public.organization_members m
       where m.organization_id = old.organization_id
         and m.role = 'owner'
         and m.user_id <> old.user_id
     )
  then
    raise exception 'An organization must keep at least one owner' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.organization_id is distinct from old.organization_id or new.user_id is distinct from old.user_id then
    raise exception 'organization_members keys are immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_last_org_owner() from public, anon, authenticated;

create or replace trigger organization_members_guard_last_owner
  before update or delete on public.organization_members
  for each row execute function private.guard_last_org_owner();

-- ---------------------------------------------------------------------------
-- organizations / organization_members policies
-- ---------------------------------------------------------------------------
drop policy if exists organizations_read_member on public.organizations;
create policy organizations_read_member on public.organizations
  for select to authenticated
  using (private.is_org_member(id));

drop policy if exists organizations_update_admin on public.organizations;
create policy organizations_update_admin on public.organizations
  for update to authenticated
  using (private.has_org_role(id, array['owner','admin']))
  with check (private.has_org_role(id, array['owner','admin']));

-- Workers see only their own membership; staff see the roster.
drop policy if exists organization_members_read on public.organization_members;
create policy organization_members_read on public.organization_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_org_role(organization_id, array['owner','admin','member'])
  );

-- Owners add anyone; admins add non-owners.
drop policy if exists organization_members_insert_admin on public.organization_members;
create policy organization_members_insert_admin on public.organization_members
  for insert to authenticated
  with check (
    private.has_org_role(organization_id, array['owner'])
    or (private.has_org_role(organization_id, array['admin']) and role <> 'owner')
  );

drop policy if exists organization_members_update_admin on public.organization_members;
create policy organization_members_update_admin on public.organization_members
  for update to authenticated
  using (
    private.has_org_role(organization_id, array['owner'])
    or (private.has_org_role(organization_id, array['admin']) and role <> 'owner')
  )
  with check (
    private.has_org_role(organization_id, array['owner'])
    or (private.has_org_role(organization_id, array['admin']) and role <> 'owner')
  );

-- Anyone may leave; owners remove anyone; admins remove non-owners.
drop policy if exists organization_members_delete on public.organization_members;
create policy organization_members_delete on public.organization_members
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_org_role(organization_id, array['owner'])
    or (private.has_org_role(organization_id, array['admin']) and role <> 'owner')
  );

-- ---------------------------------------------------------------------------
-- cases: opt-in sharing at creation, immutable afterwards
-- ---------------------------------------------------------------------------
alter table public.cases
  add column if not exists organization_id uuid
  references public.organizations(id) on delete restrict;
create index if not exists cases_organization_idx
  on public.cases(organization_id, owner_id) where organization_id is not null;

-- INSERT only. There is deliberately no UPDATE grant on organization_id.
grant insert (organization_id) on public.cases to authenticated;

-- RESTRICTIVE: ANDed with the existing owner check, so a case can only be
-- shared into an organization its owner belongs to.
drop policy if exists cases_insert_org_membership on public.cases;
create policy cases_insert_org_membership on public.cases
  as restrictive for insert to authenticated
  with check (organization_id is null or private.is_org_member(organization_id));

drop policy if exists cases_read_org on public.cases;
create policy cases_read_org on public.cases
  for select to authenticated
  using (private.org_shared_visible(organization_id, owner_id));

create or replace function private.reject_case_organization_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'cases.organization_id is set at creation and immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.reject_case_organization_change() from public, anon, authenticated;

create or replace trigger cases_organization_immutable
  before update on public.cases
  for each row execute function private.reject_case_organization_change();

-- ---------------------------------------------------------------------------
-- child tables inherit organization_id from their case (approvals: draft)
-- ---------------------------------------------------------------------------
create or replace function private.inherit_case_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if tg_table_name = 'approvals' then
      select d.organization_id into new.organization_id
      from public.correspondence_drafts d where d.id = new.draft_id;
    else
      select c.organization_id into new.organization_id
      from public.cases c where c.id = new.case_id;
    end if;
    return new;
  end if;
  if new.organization_id is distinct from old.organization_id then
    raise exception '%.organization_id is inherited from the case and immutable', tg_table_name
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.inherit_case_organization() from public, anon, authenticated;

do $$
declare
  target record;
begin
  for target in
    select * from (values
      ('source_documents',      'owner_id'),
      ('document_pages',        'owner_id'),
      ('document_translations', 'owner_id'),
      ('case_messages',         'owner_id'),
      ('extracted_facts',       'owner_id'),
      ('correspondence_drafts', 'owner_id'),
      ('approvals',             'user_id'),
      ('tasks',                 'owner_id')
    ) as t(table_name, owner_column)
  loop
    if to_regclass('public.' || target.table_name) is null then
      continue;
    end if;
    execute format(
      'alter table public.%I add column if not exists organization_id uuid references public.organizations(id) on delete restrict',
      target.table_name);
    execute format(
      'create index if not exists %I on public.%I(organization_id) where organization_id is not null',
      target.table_name || '_organization_idx', target.table_name);
    execute format(
      'create or replace trigger %I before insert or update on public.%I for each row execute function private.inherit_case_organization()',
      target.table_name || '_inherit_organization', target.table_name);
    execute format('drop policy if exists %I on public.%I',
      target.table_name || '_read_org', target.table_name);
    execute format(
      'create policy %I on public.%I for select to authenticated using (private.org_shared_visible(organization_id, %I))',
      target.table_name || '_read_org', target.table_name, target.owner_column);
  end loop;
end;
$$;
