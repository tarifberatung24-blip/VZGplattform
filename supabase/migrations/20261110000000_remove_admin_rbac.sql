-- Remove the admin RBAC that shipped with the deleted Admin Dashboard.
--
-- `20261109000000_admin_rbac.sql` added `profiles.role`, the `user_role` enum and a
-- self-referential policy:
--
--   CREATE POLICY "Admin full access" ON public.profiles
--   FOR ALL TO authenticated
--   USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'super_admin');
--
-- That policy reads `public.profiles` from inside a policy on `public.profiles`, so
-- Postgres raises 42P17 (infinite recursion in policy) for every authenticated read of
-- the table. Production recorded the failure from 2026-11-09 02:44 onward
-- (`[onboarding-gate] ... code: '42P17'`), and every signed-in read of `profiles`
-- (`/dashboard`, `/profil`, onboarding, notifications) returned an error that the app
-- could only fail open on.
--
-- Reads fall back to the baseline `profiles_read_own` policy, which was never removed,
-- so dropping this policy restores correct owner-scoped access.
--
-- Reversible: re-apply `20261109000000_admin_rbac.sql` to recreate the enum, the column
-- and the policy — but rewrite the policy without the recursion (e.g. a SECURITY DEFINER
-- helper, or a separate `admin_users` table the policy may read).

drop policy if exists "Admin full access" on public.profiles;
alter table public.profiles drop column if exists role;
drop type if exists user_role;
