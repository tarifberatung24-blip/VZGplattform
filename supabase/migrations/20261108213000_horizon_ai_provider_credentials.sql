-- Per-user encrypted credentials for the HORIZON AI provider registry.
-- Access is server-mediated only; the API validates the signed-in admin and filters by owner_id.
create table if not exists public.horizon_ai_provider_credentials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider_id text not null check (provider_id in ('ollama','openai','anthropic','openrouter','hermes','lm-studio','vllm')),
  encrypted_api_key text,
  model_hint text,
  enabled boolean not null default true,
  key_version smallint not null default 1 check (key_version = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider_id),
  check (model_hint is null or length(model_hint) <= 160)
);

create index if not exists horizon_ai_provider_credentials_owner_idx
  on public.horizon_ai_provider_credentials (owner_id);

alter table public.horizon_ai_provider_credentials enable row level security;

-- No direct Data API access: all reads/writes must pass through the authenticated server route.
revoke all on table public.horizon_ai_provider_credentials from anon, authenticated;
grant all on table public.horizon_ai_provider_credentials to service_role;

comment on table public.horizon_ai_provider_credentials is
  'Server-only encrypted AI provider credentials; plaintext secrets must never be stored or returned.';
comment on column public.horizon_ai_provider_credentials.encrypted_api_key is
  'Versioned AES-256-GCM envelope; decryption key material exists only in server environment.';
