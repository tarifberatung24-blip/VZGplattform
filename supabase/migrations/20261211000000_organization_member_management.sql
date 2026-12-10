-- Welcome Desk team screen: an organization's owner/admin adds members by the
-- e-mail of an existing account and lists the roster with e-mails.
--
-- Both functions are SECURITY DEFINER only because the e-mail lives in
-- auth.users, which `authenticated` cannot read. Each one re-checks the caller's
-- own role in the organization (private.has_org_role) before touching anything,
-- so a non-staff caller learns nothing about which e-mails exist. Removal needs
-- no function: the existing organization_members delete policy and the
-- last-owner trigger already cover it.
--
-- Additive and idempotent. No existing object is changed.

create or replace function public.add_organization_member_by_email(
  p_organization_id uuid,
  p_email text,
  p_role text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target uuid;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('worker', 'member', 'admin') then
    raise exception 'invalid role' using errcode = '22023';
  end if;
  if not private.has_org_role(p_organization_id, array['owner', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select u.id into v_target
  from auth.users u
  where lower(u.email) = lower(btrim(p_email))
  limit 1;
  if v_target is null then
    return 'not_found';
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (p_organization_id, v_target, p_role)
  on conflict (organization_id, user_id) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return 'already_member';
  end if;
  return 'added';
end;
$$;

create or replace function public.list_organization_members(p_organization_id uuid)
returns table (user_id uuid, role text, email text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, m.role, u.email::text, m.created_at
  from public.organization_members m
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_organization_id
    and private.has_org_role(p_organization_id, array['owner', 'admin'])
  order by m.created_at
$$;

revoke all on function public.add_organization_member_by_email(uuid, text, text) from public, anon;
revoke all on function public.list_organization_members(uuid) from public, anon;
grant execute on function public.add_organization_member_by_email(uuid, text, text) to authenticated, service_role;
grant execute on function public.list_organization_members(uuid) to authenticated, service_role;
