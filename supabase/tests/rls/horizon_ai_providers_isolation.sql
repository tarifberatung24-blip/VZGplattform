-- HORIZON custom AI providers: server-mediated access only.
--
-- Runs only against a disposable local/staging database after applying, in order:
--   1. supabase/tests/rls/README_agent_runs_local_harness.sql  (roles, auth schema)
--   2. supabase/migrations/20261108220105_horizon_ai_provider_credentials.sql
--   3. supabase/migrations/20261111140000_horizon_ai_providers.sql
--
-- Never run against the production project. The transaction rolls back its
-- synthetic fixture, so it leaves no rows behind.
--
-- Two properties are checked: the Data API cannot reach the registry at all, and the
-- widened credential CHECK accepts a custom slug while the credential vault still
-- refuses an id that is not a slug.
--
-- This file proves database-level behaviour only. It is NOT a substitute for the
-- unit/contract tests; it is the real-database check they cannot make. If it cannot
-- be run, it is reported as not executed, not as passing.

begin;

-- A provider written the way the server route writes it (as service_role).
insert into public.horizon_ai_providers (id, label, protocol, base_url)
values ('my-endpoint', 'My Endpoint', 'openai', 'https://api.example.invalid/v1');

-- service_role can read and write, because that is the server path.
do $$
declare
  n integer;
begin
  set local role service_role;
  select count(*) into n from public.horizon_ai_providers where id = 'my-endpoint';
  if n <> 1 then raise exception 'PROVIDER_RLS_FAILED: service_role sees % rows, expected 1', n; end if;
  reset role;
end;
$$;

-- anon cannot SELECT: there is no grant, so the refusal is `insufficient_privilege`.
do $$
begin
  set local role anon;
  begin
    perform count(*) from public.horizon_ai_providers;
    raise exception 'PROVIDER_RLS_FAILED: anon read the provider registry';
  exception
    when insufficient_privilege then null; -- expected
  end;
  reset role;
end;
$$;

-- authenticated cannot read, insert, update or delete.
do $$
begin
  set local role authenticated;
  begin
    perform count(*) from public.horizon_ai_providers;
    raise exception 'PROVIDER_RLS_FAILED: authenticated read the provider registry';
  exception
    when insufficient_privilege then null; -- expected
  end;
  begin
    insert into public.horizon_ai_providers (id, label, protocol, base_url) values ('x-1', 'x', 'openai', 'https://x.invalid');
    raise exception 'PROVIDER_RLS_FAILED: authenticated inserted a provider';
  exception
    when insufficient_privilege then null; -- expected
  end;
  begin
    update public.horizon_ai_providers set label = 'y' where id = 'my-endpoint';
    raise exception 'PROVIDER_RLS_FAILED: authenticated updated a provider';
  exception
    when insufficient_privilege then null; -- expected
  end;
  begin
    delete from public.horizon_ai_providers where id = 'my-endpoint';
    raise exception 'PROVIDER_RLS_FAILED: authenticated deleted a provider';
  exception
    when insufficient_privilege then null; -- expected
  end;
  reset role;
end;
$$;

-- The widened credential CHECK accepts a custom slug, and still refuses a non-slug.
do $$
declare
  owner uuid;
begin
  insert into auth.users (email) values ('provider-rls@example.invalid') returning id into owner;

  -- A custom slug is accepted now (before this migration the CHECK allowed only the
  -- seven built-in ids, so this insert would have failed).
  insert into public.horizon_ai_provider_credentials (owner_id, provider_id, encrypted_api_key)
  values (owner, 'my-endpoint', 'v1.k1.aXY.dGFn.Y2lwaGVy');

  -- An id that is not a slug is still refused.
  begin
    insert into public.horizon_ai_provider_credentials (owner_id, provider_id, encrypted_api_key)
    values (owner, 'Not A Slug', 'v1.k1.aXY.dGFn.Y2lwaGVy');
    raise exception 'PROVIDER_RLS_FAILED: credential vault accepted a non-slug provider id';
  exception
    when check_violation then null; -- expected
  end;
end;
$$;

rollback;
