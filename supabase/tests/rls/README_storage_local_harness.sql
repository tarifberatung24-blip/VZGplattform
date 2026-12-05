-- Minimal Supabase `storage` / `extensions` stand-in for local and CI dry runs.
--
-- Applied after README_agent_runs_local_harness.sql (roles, `auth` schema) so the
-- full chain in supabase/migrations can be replayed on a plain PostgreSQL. Only
-- the objects the migrations actually reference are created; this is NOT a copy
-- of Supabase Storage and is never applied to a real Supabase project.
create schema if not exists storage;
create schema if not exists extensions;
do $$
begin
  create publication supabase_realtime;
exception
  when duplicate_object then null;
end;
$$;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  owner uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text,
  owner uuid,
  metadata jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
grant usage on schema auth, storage to anon, authenticated, service_role;
