-- EU-Workforce Welcome Desk: owner-scoped onboarding checklist, one row per
-- step of one worker's case.
--
-- The Welcome Desk keeps a case per worker on the canonical owner-scoped
-- `public.cases` spine. This table holds that case's checklist state — the six
-- administrative steps (Anmeldung, Steuer-ID, SV-Nummer, Krankenkasse,
-- Bankkonto, Kindergeld) and whether each is done. The case carries the
-- ownership; this table only carries the step state, and it is keyed by
-- `(case_id, step_key)` so a step is written once and updated in place.
--
-- Additive and idempotent. Code that reads this table must treat a missing table
-- as "checklist not saved" and fall back to the in-memory checklist from
-- `lib/welcome-desk/checklist.ts`, so merging the code before applying this
-- migration is safe.
--
-- Privacy: a row stores a status, an optional short note and who touched it —
-- no document bytes, no OCR text and no extracted value. The checklist state is
-- about the worker's paperwork, not about the worker's data.

-- 1. Owner-scoped checklist items. `owner_id` is denormalized from the case so
--    the RLS policy is a plain `auth.uid()` check, the same shape every other
--    owner-scoped table uses.
create table if not exists public.welcome_desk_checklist_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid not null,
  step_key text not null check (step_key in (
    'anmeldung','steuer_id','sv_nummer','krankenkasse','bankkonto','kindergeld'
  )),
  status text not null default 'todo' check (status in (
    'todo','in_progress','done','blocked','not_applicable'
  )),
  -- The worker's own language, stored with the state so the checklist renders in
  -- the right language even if the case locale changes later.
  worker_language text not null default 'bg' check (worker_language in ('bg','ro','de')),
  note text check (note is null or length(note) <= 500),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (case_id, step_key)
);

-- The case FK exists in production; add it only when the case table is present
-- so this file also applies on the bare roles+auth harness.
do $$
begin
  if to_regclass('public.cases') is not null
     and not exists (select 1 from pg_constraint where conname = 'welcome_desk_checklist_items_case_fk') then
    alter table public.welcome_desk_checklist_items
      add constraint welcome_desk_checklist_items_case_fk
      foreign key (case_id) references public.cases(id) on delete cascade;
  end if;
end;
$$;

create index if not exists welcome_desk_checklist_owner_idx
  on public.welcome_desk_checklist_items(owner_id, created_at desc);
create index if not exists welcome_desk_checklist_case_idx
  on public.welcome_desk_checklist_items(case_id);

-- Keep `updated_at` honest without trusting the client to send it.
create or replace function public.welcome_desk_checklist_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists welcome_desk_checklist_touch on public.welcome_desk_checklist_items;
create trigger welcome_desk_checklist_touch
  before update on public.welcome_desk_checklist_items
  for each row execute function public.welcome_desk_checklist_touch();

alter table public.welcome_desk_checklist_items enable row level security;

revoke all on public.welcome_desk_checklist_items from anon, authenticated;
grant select, insert, update, delete on public.welcome_desk_checklist_items to authenticated;
grant all on public.welcome_desk_checklist_items to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'welcome_desk_checklist_items'
      and policyname = 'welcome_desk_checklist_owner_all'
  ) then
    execute $policy$create policy welcome_desk_checklist_owner_all on public.welcome_desk_checklist_items
      for all to authenticated
      using ((select auth.uid()) = owner_id)
      with check ((select auth.uid()) = owner_id)$policy$;
  end if;
end;
$$;
