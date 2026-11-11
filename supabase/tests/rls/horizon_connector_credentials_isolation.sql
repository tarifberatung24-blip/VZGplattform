-- HORIZON connector credentials: server-mediated access only.
--
-- Runs only against a disposable local/staging database after applying, in order:
--   1. supabase/tests/rls/README_agent_runs_local_harness.sql  (roles, auth schema)
--   2. supabase/migrations/20261111120000_horizon_connector_credentials.sql
--
-- Never run against the production project. The transaction rolls back its
-- synthetic fixture, so it leaves no rows behind.
--
-- The property under test is the reason this table can hold a mail password: the
-- Data API must not be able to read or write it at all. There is no policy and no
-- grant to `anon` or `authenticated`, so every statement from a client role is
-- refused by the grant layer — before RLS is even consulted. `service_role` reaches
-- it only through the server route.
--
-- This file proves database-level behaviour only. It is NOT a substitute for the
-- unit/contract tests; it is the real-database check they cannot make. If it cannot
-- be run, it is reported as not executed, not as passing.

begin;

-- A stored envelope, written the way the server route writes it (as service_role).
insert into public.horizon_connector_credentials (connector_key, config, encrypted_secret, enabled)
values ('smtp', '{"host":"smtp.example.invalid","port":"465","from":"no-reply@example.invalid"}'::jsonb,
        'v1.k1.aXY.dGFn.Y2lwaGVy', true);

-- service_role can read and write, because that is the server path.
do $$
declare
  n integer;
begin
  set local role service_role;
  select count(*) into n from public.horizon_connector_credentials where connector_key = 'smtp';
  if n <> 1 then raise exception 'CONNECTOR_RLS_FAILED: service_role sees % rows, expected 1', n; end if;
  reset role;
end;
$$;

-- anon cannot SELECT: there is no grant, so the refusal is `insufficient_privilege`.
do $$
begin
  set local role anon;
  begin
    perform count(*) from public.horizon_connector_credentials;
    raise exception 'CONNECTOR_RLS_FAILED: anon read the credentials table';
  exception
    when insufficient_privilege then null; -- expected
  end;
  reset role;
end;
$$;

-- authenticated cannot SELECT either.
do $$
begin
  set local role authenticated;
  begin
    perform count(*) from public.horizon_connector_credentials;
    raise exception 'CONNECTOR_RLS_FAILED: authenticated read the credentials table';
  exception
    when insufficient_privilege then null; -- expected
  end;
  reset role;
end;
$$;

-- authenticated cannot INSERT, UPDATE or DELETE, even for its own key.
do $$
begin
  set local role authenticated;
  begin
    insert into public.horizon_connector_credentials (connector_key) values ('smtp');
    raise exception 'CONNECTOR_RLS_FAILED: authenticated inserted a connector row';
  exception
    when insufficient_privilege then null; -- expected
  end;
  begin
    update public.horizon_connector_credentials set enabled = false where connector_key = 'smtp';
    raise exception 'CONNECTOR_RLS_FAILED: authenticated updated a connector row';
  exception
    when insufficient_privilege then null; -- expected
  end;
  begin
    delete from public.horizon_connector_credentials where connector_key = 'smtp';
    raise exception 'CONNECTOR_RLS_FAILED: authenticated deleted a connector row';
  exception
    when insufficient_privilege then null; -- expected
  end;
  reset role;
end;
$$;

-- The connector key is unique, so a save updates one row instead of accumulating.
do $$
begin
  begin
    insert into public.horizon_connector_credentials (connector_key) values ('smtp');
    raise exception 'CONNECTOR_RLS_FAILED: duplicate connector_key accepted';
  exception
    when unique_violation then null; -- expected
  end;
end;
$$;

rollback;
