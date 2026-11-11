-- Connector credentials the owner configures from the admin console, stored encrypted.
--
-- This is what lets the deployment actually send mail without editing Render
-- environment variables by hand: the SMTP password (and any future connector
-- secret) lives here as a versioned AES-256-GCM envelope, next to its
-- non-secret configuration.
--
-- Access is server-mediated only. There is no anon or authenticated grant and RLS
-- is on with no policy, so the Data API cannot read or write this table at all;
-- every access passes through the authenticated server route, which decrypts with
-- key material that exists only in the server environment.
create table if not exists public.horizon_connector_credentials (
  id uuid primary key default gen_random_uuid(),
  -- A stable key for the connector, e.g. 'smtp'. One row per connector.
  connector_key text not null,
  -- Non-secret configuration (host, port, secure, from, user, model hint, …).
  config jsonb not null default '{}'::jsonb,
  -- The versioned AES-256-GCM envelope. Never plaintext, never returned to a client.
  encrypted_secret text,
  enabled boolean not null default true,
  -- Who last changed it, for the audit trail the console also writes.
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (connector_key),
  check (char_length(connector_key) between 1 and 64)
);

alter table public.horizon_connector_credentials enable row level security;

-- No direct Data API access at all: reads and writes must pass through the server route.
revoke all on table public.horizon_connector_credentials from anon, authenticated;
grant all on table public.horizon_connector_credentials to service_role;

comment on table public.horizon_connector_credentials is
  'Server-only encrypted connector credentials configured from the admin console; plaintext secrets must never be stored or returned.';
comment on column public.horizon_connector_credentials.encrypted_secret is
  'Versioned AES-256-GCM envelope; decryption key material exists only in the server environment.';
