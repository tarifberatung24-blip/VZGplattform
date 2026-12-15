-- Add the service-preference onboarding step without rewriting existing profiles.
--
-- Additive only: three nullable columns, a length/limit check on the new values,
-- an expanded onboarding_step check that keeps every legacy value, and column
-- grants for the authenticated application. No existing column or policy is
-- changed; public.profiles stays strictly owner-scoped through profiles_read_own,
-- profiles_insert_own and profiles_update_own.
begin;

alter table public.profiles
  add column if not exists service_priorities text[],
  add column if not exists service_need_text text,
  add column if not exists services_selected_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_service_need_text_check;

alter table public.profiles
  add constraint profiles_service_need_text_check
  check (service_need_text is null or char_length(service_need_text) <= 1000)
  not valid;

alter table public.profiles
  validate constraint profiles_service_need_text_check;

alter table public.profiles
  drop constraint if exists profiles_service_priorities_limit_check;

alter table public.profiles
  add constraint profiles_service_priorities_limit_check
  check (service_priorities is null or cardinality(service_priorities) <= 4)
  not valid;

alter table public.profiles
  validate constraint profiles_service_priorities_limit_check;

-- Legacy values remain valid so profiles persisted before this step continue
-- through the resolver and keep their current onboarding state.
alter table public.profiles
  drop constraint if exists profiles_onboarding_step_check;

alter table public.profiles
  add constraint profiles_onboarding_step_check
  check (onboarding_step in ('language', 'services', 'profile', 'tour', 'email', 'finish', 'completed'))
  not valid;

alter table public.profiles
  validate constraint profiles_onboarding_step_check;

grant update (service_priorities, service_need_text, services_selected_at)
  on public.profiles to authenticated;

commit;
