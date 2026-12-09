-- Audit L8: the Welcome Desk scope rested on the title prefix `Welcome Desk ·`,
-- and owners can UPDATE `cases.title`. `cases.module` is an explicit scope marker:
--   * set once on insert (from the title prefix, which is how the app creates WD cases),
--   * immutable for ordinary roles afterwards (the client has no grant on the column
--     and the trigger restores the old value), so renaming a case cannot change scope.
-- The app reads the column when it exists and falls back to the title prefix before this runs.

alter table public.cases add column if not exists module text not null default 'general';

-- Backfill existing rows (the guard trigger below is created afterwards, so it does not interfere).
update public.cases set module = 'welcome_desk'
where module = 'general' and title like 'Welcome Desk ·%';

alter table public.cases drop constraint if exists cases_module_check;
alter table public.cases add constraint cases_module_check check (module in ('general', 'welcome_desk'));

create index if not exists cases_module_owner_idx on public.cases(module, owner_id);

create or replace function public.cases_module_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    if current_user not in ('service_role', 'postgres', 'supabase_admin') or new.module = 'general' then
      new.module := case when new.title like 'Welcome Desk ·%' then 'welcome_desk' else 'general' end;
    end if;
  elsif current_user not in ('service_role', 'postgres', 'supabase_admin') then
    new.module := old.module;
  end if;
  return new;
end;
$$;

drop trigger if exists cases_module_guard on public.cases;
create trigger cases_module_guard
  before insert or update on public.cases
  for each row execute function public.cases_module_guard();

-- No grant on the column: authenticated/anon cannot write it directly. SELECT follows the
-- existing table-level policy, so staff queries can read it.
