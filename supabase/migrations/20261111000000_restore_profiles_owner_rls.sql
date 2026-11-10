-- Restore owner-scoped RLS on public.profiles.
--
-- `20261109000000_admin_rbac.sql` added a self-referential, permissive
-- "Admin full access" policy on public.profiles. Postgres rejects that at plan
-- time with 42P17 (infinite recursion in policy), so every authenticated read of
-- profiles failed; production recorded `[onboarding-gate] ... code: '42P17'`
-- from 2026-11-09 02:44 to 08:49.
--
-- After that window the recursion was gone but so was the owner scope: a direct
-- read against production on 2026-11-09/10 showed a signed-in user reading every
-- row of public.profiles (36 rows, including other people's first_name,
-- last_name, monthly_income, household_size) and successfully inserting and
-- updating rows it does not own. `public.cases` was still correctly isolated, so
-- the failure was specific to profiles. The `role` column and the `user_role`
-- enum the RBAC migration shipped are unused by the application.
--
-- This migration makes public.profiles owner-scoped again regardless of how the
-- recursion was worked around: RLS is enabled, every policy currently on the
-- table is dropped, and the three canonical owner policies are recreated. The
-- "drop every policy" step is deliberate — the table is owner-scoped by design,
-- the only other policy that ever existed here was the RBAC one, and none of the
-- application's reads or writes needs anything else.
--
-- Safe for the application: every read and write of public.profiles filters by
-- the caller's own id (dashboard, /profil, onboarding, notifications, optimize,
-- guide, letter generation). The admin views read through the service-role
-- client (`lib/journey/db.ts`), which bypasses RLS.
--
-- Reversible: re-apply `20261109000000_admin_rbac.sql` to recreate the column and
-- the enum, but rewrite its policy without the recursion (a SECURITY DEFINER
-- helper, or a separate admin table the policy may read).

alter table public.profiles enable row level security;

do $$
declare
  existing record;
begin
  for existing in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy if exists %I on public.profiles', existing.policyname);
  end loop;
end;
$$;

do $$
declare
  spec record;
begin
  for spec in
    select * from (values
      ('profiles_read_own',   'select', 'using ((select auth.uid()) = id)'),
      ('profiles_insert_own', 'insert', 'with check ((select auth.uid()) = id)'),
      ('profiles_update_own', 'update', 'using ((select auth.uid()) = id) with check ((select auth.uid()) = id)')
    ) as t(policy_name, command, clause)
  loop
    execute format(
      'create policy %I on public.profiles for %s to authenticated %s',
      spec.policy_name, spec.command, spec.clause
    );
  end loop;
end;
$$;

alter table public.profiles drop column if exists role;
drop type if exists user_role;
