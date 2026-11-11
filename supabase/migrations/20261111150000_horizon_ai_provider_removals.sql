-- Removals of AI providers the owner has taken out of service.
--
-- A provider the owner added from the console lives in `horizon_ai_providers` and is
-- removed by deleting its row. A built-in provider is compiled into the code, so it
-- cannot be deleted — removing it records its id here instead. That row is what makes
-- the removal real: the provider stops appearing in the console, its stored credential
-- is deleted, and the runtime refuses to select it. It is a decision, not a soft flag
-- on the provider, so the built-in list stays code-owned and this table only says what
-- the owner has switched off.
--
-- Access is server-mediated only: RLS is on with no policy and there is no anon or
-- authenticated grant, so the Data API cannot read or write it. The table holds no
-- secret. To restore a built-in provider an operator deletes its row here.
create table if not exists public.horizon_ai_provider_removals (
  id text primary key,
  removed_by uuid references auth.users(id) on delete set null,
  removed_at timestamptz not null default now(),
  check (id ~ '^[a-z0-9][a-z0-9-]{1,31}$')
);

alter table public.horizon_ai_provider_removals enable row level security;

-- No direct Data API access at all: reads and writes must pass through the server route.
revoke all on table public.horizon_ai_provider_removals from anon, authenticated;
grant all on table public.horizon_ai_provider_removals to service_role;

comment on table public.horizon_ai_provider_removals is
  'Built-in AI provider ids the owner removed from the console; a row here hides the provider, purges its credential and makes the runtime refuse it. No secret.';
