create table if not exists public.welcome_desk_hiring_candidates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  role text not null check (length(btrim(role)) between 1 and 200),
  site text not null check (length(btrim(site)) between 1 and 200),
  language text not null check (language in ('bg', 'ro', 'de')),
  contact text not null check (length(btrim(contact)) between 1 and 320),
  stage text not null default 'new' check (stage in ('new', 'screening', 'offer', 'hired', 'onboarding')),
  onboarding_case_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint welcome_desk_hiring_candidates_case_owner_fk
    foreign key (onboarding_case_id, owner_id)
    references public.cases(id, owner_id) on delete cascade
);

create index if not exists welcome_desk_hiring_owner_stage_idx
  on public.welcome_desk_hiring_candidates(owner_id, stage, created_at desc);
create index if not exists welcome_desk_hiring_onboarding_case_idx
  on public.welcome_desk_hiring_candidates(onboarding_case_id);

create or replace function public.welcome_desk_hiring_candidates_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists welcome_desk_hiring_candidates_touch on public.welcome_desk_hiring_candidates;
create trigger welcome_desk_hiring_candidates_touch
  before update on public.welcome_desk_hiring_candidates
  for each row execute function public.welcome_desk_hiring_candidates_touch();

alter table public.welcome_desk_hiring_candidates enable row level security;

revoke all on public.welcome_desk_hiring_candidates from anon, authenticated;
grant select, insert, update on public.welcome_desk_hiring_candidates to authenticated;
grant all on public.welcome_desk_hiring_candidates to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_hiring_candidates'
      and policyname = 'welcome_desk_hiring_candidates_owner_all'
  ) then
    execute $policy$create policy welcome_desk_hiring_candidates_owner_all
      on public.welcome_desk_hiring_candidates
      for all to authenticated
      using ((select auth.uid()) = owner_id)
      with check ((select auth.uid()) = owner_id)$policy$;
  end if;
end;
$$;
