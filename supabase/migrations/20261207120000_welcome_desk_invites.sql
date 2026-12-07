-- Explicit invite issuance and expiry contract for Welcome Desk worker links.
--
-- Until now the invite lived only as a SHA-256 hash in `extracted_facts` and its
-- expiry was measured from that row's immutable `created_at`. Renewing a link
-- replaced the hash but kept the old creation time, so a freshly rotated token
-- could already be expired. This table gives the invite its own `issued_at` and
-- `expires_at`, separate from `created_at`, so rotation always grants a full TTL.
--
-- The plaintext token is never stored; only its SHA-256 hash, one row per case.
-- Existing hashes are copied from `extracted_facts` so links issued before this
-- migration keep working; their issuance time is taken from the old creation
-- time (no token lives longer than it did before).

create table if not exists public.welcome_desk_invites (
  case_id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint welcome_desk_invites_case_owner_fk
    foreign key (case_id, owner_id)
    references public.cases(id, owner_id) on delete cascade,
  constraint welcome_desk_invites_token_hash_key unique (token_hash)
);

create index if not exists welcome_desk_invites_owner_idx
  on public.welcome_desk_invites(owner_id);

create or replace function public.welcome_desk_invites_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists welcome_desk_invites_touch on public.welcome_desk_invites;
create trigger welcome_desk_invites_touch
  before update on public.welcome_desk_invites
  for each row execute function public.welcome_desk_invites_touch();

alter table public.welcome_desk_invites enable row level security;

revoke all on public.welcome_desk_invites from anon, authenticated;
grant select, insert, update on public.welcome_desk_invites to authenticated;
grant all on public.welcome_desk_invites to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_invites'
      and policyname = 'welcome_desk_invites_owner_read'
  ) then
    create policy welcome_desk_invites_owner_read
      on public.welcome_desk_invites
      for select to authenticated
      using ((select auth.uid()) = owner_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_invites'
      and policyname = 'welcome_desk_invites_owner_insert'
  ) then
    create policy welcome_desk_invites_owner_insert
      on public.welcome_desk_invites
      for insert to authenticated
      with check ((select auth.uid()) = owner_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_invites'
      and policyname = 'welcome_desk_invites_owner_update'
  ) then
    create policy welcome_desk_invites_owner_update
      on public.welcome_desk_invites
      for update to authenticated
      using ((select auth.uid()) = owner_id)
      with check ((select auth.uid()) = owner_id);
  end if;
end;
$$;

-- Seed the new table from the legacy fact rows. `on conflict do nothing` keeps
-- the migration idempotent and skips duplicate hashes without dropping links.
insert into public.welcome_desk_invites (case_id, owner_id, token_hash, issued_at, expires_at)
select distinct on (fact.case_id)
  fact.case_id,
  fact.owner_id,
  fact.value,
  fact.created_at,
  fact.created_at + interval '30 days'
from public.extracted_facts fact
where fact.key = 'welcome_desk_invite_sha256'
  and fact.value ~ '^[a-f0-9]{64}$'
  and fact.case_id is not null
order by fact.case_id, fact.created_at desc
on conflict do nothing;
