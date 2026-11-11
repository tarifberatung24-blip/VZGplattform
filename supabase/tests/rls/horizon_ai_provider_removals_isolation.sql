-- HORIZON built-in AI provider removals: server-mediated access only.
--
-- Runs only against a disposable local/staging database after applying, in order:
--   1. supabase/tests/rls/README_agent_runs_local_harness.sql  (roles, auth schema)
--   2. supabase/migrations/20261111150000_horizon_ai_provider_removals.sql
--
-- Never run against the production project. The transaction rolls back its
-- synthetic fixture, so it leaves no rows behind.
--
-- One property is checked: the Data API cannot reach the removals table at all, so a
-- removal is only ever written through the authenticated admin route.
--
-- This file proves database-level behaviour only. It is NOT a substitute for the
-- unit/contract tests; it is the real-database check they cannot make. If it cannot
-- be run, it is reported as not executed, not as passing.

begin;

-- A removal written the way the server route writes it (as service_role).
insert into public.horizon_ai_provider_removals (id) values ('openai');

-- service_role can read and write, because that is the server path.
do $$
declare
  n integer;
begin
  set local role service_role;
  select count(*) into n from public.horizon_ai_provider_removals where id = 'openai';
  if n <> 1 then raise exception 'PROVIDER_REMOVAL_RLS_FAILED: service_role sees % rows, expected 1', n; end if;
  reset role;
end;
$$;

-- anon cannot SELECT: there is no grant, so the refusal is `insufficient_privilege`.
do $$
begin
  set local role anon;
  begin
    perform count(*) from public.horizon_ai_provider_removals;
    raise exception 'PROVIDER_REMOVAL_RLS_FAILED: anon read the removals table';
  exception
    when insufficient_privilege then null; -- expected
  end;
  reset role;
end;
$$;

-- authenticated cannot read, insert or delete.
do $$
begin
  set local role authenticated;
  begin
    perform count(*) from public.horizon_ai_provider_removals;
    raise exception 'PROVIDER_REMOVAL_RLS_FAILED: authenticated read the removals table';
  exception
    when insufficient_privilege then null; -- expected
  end;
  begin
    insert into public.horizon_ai_provider_removals (id) values ('anthropic');
    raise exception 'PROVIDER_REMOVAL_RLS_FAILED: authenticated inserted a removal';
  exception
    when insufficient_privilege then null; -- expected
  end;
  begin
    delete from public.horizon_ai_provider_removals where id = 'openai';
    raise exception 'PROVIDER_REMOVAL_RLS_FAILED: authenticated deleted a removal';
  exception
    when insufficient_privilege then null; -- expected
  end;
  reset role;
end;
$$;

-- The id CHECK still refuses a non-slug, even for service_role.
do $$
begin
  begin
    insert into public.horizon_ai_provider_removals (id) values ('Not A Slug');
    raise exception 'PROVIDER_REMOVAL_RLS_FAILED: removals table accepted a non-slug provider id';
  exception
    when check_violation then null; -- expected
  end;
end;
$$;

rollback;
