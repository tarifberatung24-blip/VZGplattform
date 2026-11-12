-- HORIZON audit trail: survives deletion, pseudonymizes, append-only.
--
-- Run only against a disposable local/staging database after applying all
-- migrations up to and including
--   supabase/migrations/20261112090100_horizon_audit_events_retention.sql
-- The transaction always rolls back. Any failed assertion raises
-- `AUDIT_TEST_FAILED: ...`.

begin;

create function pg_temp.check(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'AUDIT_TEST_FAILED: %', p_message; end if;
end;
$$;
create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims',
           json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.check(boolean, text) to authenticated;
grant execute on function pg_temp.login(uuid) to authenticated;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-0000000000a1', 'audit-u@example.invalid', 'authenticated', 'authenticated',
   '', now(), '{}', '{}'),
  ('10000000-0000-4000-8000-0000000000b1', 'audit-v@example.invalid', 'authenticated', 'authenticated',
   '', now(), '{}', '{}');

insert into public.cases (id, owner_id, title, intent) values
  ('10000000-0000-4000-8000-0000000000c1', '10000000-0000-4000-8000-0000000000a1', 'U case 1', 'reply'),
  ('10000000-0000-4000-8000-0000000000c2', '10000000-0000-4000-8000-0000000000a1', 'U case 2', 'reply'),
  ('10000000-0000-4000-8000-0000000000c3', '10000000-0000-4000-8000-0000000000b1', 'V case', 'reply');

-- written through the session client path, as the engine does
set local role authenticated;
select pg_temp.login('10000000-0000-4000-8000-0000000000a1');
insert into public.audit_events (actor_id, case_id, action) values
  ('10000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000c1', 'case_created'),
  ('10000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000c2', 'case_created'),
  ('10000000-0000-4000-8000-0000000000a1', null, 'login');

do $$
begin
  -- forging an event onto someone else's case is still impossible
  begin
    insert into public.audit_events (actor_id, case_id, action)
    values ('10000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000c3', 'forged');
    perform pg_temp.check(false, 'event forged onto a foreign case');
  exception when foreign_key_violation then null;
  end;
  -- clients cannot update or delete events
  begin
    update public.audit_events set action = 'tampered';
    perform pg_temp.check(false, 'client updated an audit event');
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.audit_events;
    perform pg_temp.check(false, 'client deleted an audit event');
  exception when insufficient_privilege then null;
  end;
  -- clients cannot choose the trigger-owned columns
  begin
    insert into public.audit_events (actor_id, case_id, action, case_ref)
    values ('10000000-0000-4000-8000-0000000000a1', null, 'x', gen_random_uuid());
    perform pg_temp.check(false, 'client set case_ref');
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select pg_temp.check(
  (select count(*) from public.audit_events
   where actor_id = '10000000-0000-4000-8000-0000000000a1' and case_ref is not distinct from case_id) = 3,
  'case_ref was not set from case_id on insert');

-- ---------------------------------------------------------------------------
-- append-only even for the table owner / service_role
-- ---------------------------------------------------------------------------
do $$
begin
  begin
    update public.audit_events set action = 'tampered' where action = 'login';
    perform pg_temp.check(false, 'owner updated action');
  exception when insufficient_privilege then null;
  end;
  begin
    update public.audit_events set metadata = '{"x":1}' where action = 'login';
    perform pg_temp.check(false, 'owner updated metadata');
  exception when insufficient_privilege then null;
  end;
  begin
    update public.audit_events set case_ref = gen_random_uuid() where case_ref is not null;
    perform pg_temp.check(false, 'owner rewrote case_ref');
  exception when insufficient_privilege then null;
  end;
  begin
    update public.audit_events set actor_id = '10000000-0000-4000-8000-0000000000b1' where action = 'login';
    perform pg_temp.check(false, 'owner reassigned actor_id');
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.audit_events where action = 'login';
    perform pg_temp.check(false, 'owner deleted without the retention flag');
  exception when insufficient_privilege then null;
  end;
  begin
    truncate public.audit_events;
    perform pg_temp.check(false, 'owner truncated without the retention flag');
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- deleting a case keeps its events, with case_ref preserved
-- ---------------------------------------------------------------------------
delete from public.cases where id = '10000000-0000-4000-8000-0000000000c1';
select pg_temp.check(
  (select count(*) from public.audit_events
   where case_ref = '10000000-0000-4000-8000-0000000000c1' and case_id is null
     and actor_id = '10000000-0000-4000-8000-0000000000a1') = 1,
  'audit event did not survive case deletion with case_ref');

-- ---------------------------------------------------------------------------
-- deleting the user keeps all events under one random pseudonym
-- ---------------------------------------------------------------------------
delete from auth.users where id = '10000000-0000-4000-8000-0000000000a1';
select pg_temp.check(
  (select count(*) from public.audit_events where actor_id is null) = 3,
  'audit events did not survive user deletion');
select pg_temp.check(
  (select count(distinct actor_pseudonym) from public.audit_events where actor_id is null) = 1,
  'a deleted user must map to exactly one pseudonym');
select pg_temp.check(
  (select bool_and(actor_pseudonym ~ '^deleted-user-[0-9a-f]{32}$'
                   and actor_pseudonym not like '%' || replace('10000000-0000-4000-8000-0000000000a1', '-', '') || '%')
   from public.audit_events where actor_id is null),
  'pseudonym has the wrong format or embeds the user id');
select pg_temp.check(
  (select count(*) from public.audit_events
   where case_ref = '10000000-0000-4000-8000-0000000000c2' and case_id is null) = 1,
  'case_ref lost when the user (and so the case) was deleted');

do $$
begin
  begin
    update public.audit_events set actor_pseudonym = 'deleted-user-' || repeat('0', 32)
    where actor_id is null;
    perform pg_temp.check(false, 'pseudonym rewritten');
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- explicit retention flag allows the purge job to delete
-- ---------------------------------------------------------------------------
set local horizon.audit_retention_purge = 'on';
delete from public.audit_events where actor_id is null and action = 'login';
select pg_temp.check(
  (select count(*) from public.audit_events where actor_id is null) = 2,
  'retention purge did not delete');
set local horizon.audit_retention_purge = 'off';

\echo 'horizon_audit_events_append_only: all assertions passed'
rollback;
