-- Close the self-service organization path (tenant/privilege escalation).
--
-- `public.create_organization(text)` made any authenticated caller the owner of
-- a new organization, and with it Welcome Desk staff. The app no longer offers
-- this path (the API route answers 403); this revokes the RPC from
-- `authenticated` so it cannot be called directly through the Data API either.
-- Organizations are created by the platform operator (service_role); owners and
-- admins then add staff and workers through organization_members RLS.
--
-- Additive and idempotent. Existing organizations and memberships are untouched.
revoke execute on function public.create_organization(text) from authenticated;
revoke execute on function public.create_organization(text) from public, anon;
grant execute on function public.create_organization(text) to service_role;
