-- Custom AI providers the owner adds from the AI control center.
--
-- Until now the provider registry was a fixed list compiled into the code, so
-- connecting a new OpenAI-compatible endpoint meant a code change and a deploy.
-- This table makes the registry data: the owner adds a provider (id, label,
-- protocol, base URL, optional model), stores its key in the existing credential
-- vault, and removes it again — all from the console, no deploy.
--
-- Access is server-mediated only. There is no anon or authenticated grant and RLS
-- is on with no policy, so the Data API cannot read or write this table at all;
-- every access passes through the authenticated admin route. The table holds no
-- secret — the key lives in `horizon_ai_provider_credentials`, sealed with the
-- server-side envelope.
create table if not exists public.horizon_ai_providers (
  id text primary key,
  label text not null,
  protocol text not null check (protocol in ('openai','anthropic','ollama')),
  base_url text not null,
  model_hint text,
  enabled boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (id ~ '^[a-z0-9][a-z0-9-]{1,31}$'),
  check (char_length(label) between 1 and 80),
  check (char_length(base_url) between 1 and 2048),
  check (model_hint is null or char_length(model_hint) <= 160)
);

alter table public.horizon_ai_providers enable row level security;

-- No direct Data API access at all: reads and writes must pass through the server route.
revoke all on table public.horizon_ai_providers from anon, authenticated;
grant all on table public.horizon_ai_providers to service_role;

comment on table public.horizon_ai_providers is
  'Server-only registry of custom AI providers added from the admin console; holds no secret, the key lives in horizon_ai_provider_credentials.';

-- The credential vault originally allowed only the seven built-in ids. A custom
-- provider stores its key in the same vault, so the CHECK must accept any valid
-- provider id.
--
-- Guarded on the vault's presence so this file also applies cleanly on a bare
-- validation harness (roles + `auth` schema only), which is how the manual
-- migration workflow checks a single file in isolation. Where the vault exists —
-- production, and any database that ran the earlier migration — the check is
-- widened. The whole block is idempotent: a re-run drops and re-adds nothing that
-- is already in place.
do $$
begin
  if to_regclass('public.horizon_ai_provider_credentials') is null then
    raise notice 'horizon_ai_provider_credentials absent; skipping provider_id check widening';
    return;
  end if;

  alter table public.horizon_ai_provider_credentials
    drop constraint if exists horizon_ai_provider_credentials_provider_id_check;

  if not exists (
    select 1 from pg_constraint
    where conname = 'horizon_ai_provider_credentials_provider_id_format'
      and conrelid = 'public.horizon_ai_provider_credentials'::regclass
  ) then
    alter table public.horizon_ai_provider_credentials
      add constraint horizon_ai_provider_credentials_provider_id_format
      check (provider_id ~ '^[a-z0-9][a-z0-9-]{1,31}$');
  end if;
end;
$$;
