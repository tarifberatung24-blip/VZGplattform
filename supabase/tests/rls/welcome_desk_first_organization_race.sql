-- Run against a disposable migrated database after
-- 20261209090000_welcome_desk_consent_and_trail_integrity.sql.
--
-- Two overlapping calls of public.welcome_desk_create_first_organization by the
-- same user must leave exactly one organization. Session A calls the RPC inside an
-- open transaction (holding the per-user advisory lock). Session B, on a second
-- connection, calls it and must wait until A commits; B then finds the membership
-- and returns the same organization with created = false.
--
-- Both sessions are driven through dblink (contrib). If dblink cannot be created,
-- the check is skipped with a notice. The test commits its fixtures on purpose
-- (separate sessions cannot see uncommitted rows) and removes them at the end.
-- Never run against production.

do $$
begin
  create extension if not exists dblink;
exception when others then
  raise notice 'dblink unavailable (%): concurrency check will be skipped', sqlerrm;
end;
$$;

do $$
declare
  v_uid constant uuid := 'e7100000-0000-4000-8000-000000000001';
  v_conn text := format('dbname=%s user=%s host=%s port=%s', current_database(), current_user, coalesce(nullif(split_part(current_setting('unix_socket_directories'), ',', 1), ''), 'localhost'), current_setting('port'));
  v_call text;
  v_created_a boolean;
  v_org_a uuid;
  v_created_b boolean;
  v_org_b uuid;
  v_busy boolean := false;
  v_i integer;
  v_orgs integer;
  v_members integer;
begin
  if not exists (select 1 from pg_extension where extname = 'dblink') then
    raise notice 'dblink unavailable: skipping the concurrency check';
    return;
  end if;

  -- Clean slate for the fixture user.

  v_call := format(
    $q$select organization_id, created from public.welcome_desk_create_first_organization('Race GmbH')$q$);

  perform dblink_connect('wd_race_a', v_conn);
  perform dblink_connect('wd_race_b', v_conn);
  -- Other sessions cannot see uncommitted rows: commit the fixture user first.
  perform dblink_exec('wd_race_a', format(
    $q$insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
       values (%L, 'wd-race@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now())$q$, v_uid));
  perform dblink_exec('wd_race_a', 'begin');
  perform 1 from dblink('wd_race_a', format($q$select set_config('request.jwt.claim.sub', %L, true)$q$, v_uid)) as t(x text);
  perform dblink_exec('wd_race_a', 'set local role authenticated');
  select organization_id, created into v_org_a, v_created_a
  from dblink('wd_race_a', v_call) as t(organization_id uuid, created boolean);

  perform dblink_exec('wd_race_b', 'begin');
  perform 1 from dblink('wd_race_b', format($q$select set_config('request.jwt.claim.sub', %L, true)$q$, v_uid)) as t(x text);
  perform dblink_exec('wd_race_b', 'set local role authenticated');
  perform dblink_send_query('wd_race_b', v_call);

  -- B must still be waiting while A holds the lock.
  for v_i in 1..15 loop
    perform pg_sleep(0.1);
    exit when dblink_is_busy('wd_race_b') = 0;
  end loop;
  v_busy := dblink_is_busy('wd_race_b') = 1;

  perform dblink_exec('wd_race_a', 'commit');

  select organization_id, created into v_org_b, v_created_b
  from dblink_get_result('wd_race_b') as t(organization_id uuid, created boolean);
  -- Drain the async result set before sending another command on B.
  perform 1 from dblink_get_result('wd_race_b') as t(organization_id uuid, created boolean);
  perform dblink_exec('wd_race_b', 'commit');

  select count(*) into v_orgs from public.organizations where created_by = v_uid;
  select count(*) into v_members from public.organization_members where user_id = v_uid and role = 'owner';

  -- Remove the committed fixtures through a connection of their own.
  perform dblink_exec('wd_race_a', format($q$delete from public.organizations where created_by = %L$q$, v_uid));
  perform dblink_exec('wd_race_a', format($q$delete from auth.users where id = %L$q$, v_uid));
  perform dblink_disconnect('wd_race_a');
  perform dblink_disconnect('wd_race_b');

  if not v_busy then
    raise exception 'RLS_TEST_FAILED: the second concurrent call did not wait for the first';
  end if;
  if v_created_a is distinct from true or v_created_b is distinct from false then
    raise exception 'RLS_TEST_FAILED: expected created=true then created=false, got % and %', v_created_a, v_created_b;
  end if;
  if v_org_a is distinct from v_org_b then
    raise exception 'RLS_TEST_FAILED: concurrent calls returned different organizations';
  end if;
  if v_orgs <> 1 or v_members <> 1 then
    raise exception 'RLS_TEST_FAILED: two overlapping calls left % organizations and % owner memberships', v_orgs, v_members;
  end if;
  raise notice 'welcome_desk_create_first_organization: two overlapping calls left one organization';
end;
$$;
