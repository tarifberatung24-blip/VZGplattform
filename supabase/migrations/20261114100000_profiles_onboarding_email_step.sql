-- Allow the optional email onboarding step without rewriting existing profiles.
-- Legacy values remain valid so profiles persisted before the new step continue
-- through the existing resolver and keep their current onboarding state.
begin;

alter table public.profiles
  drop constraint if exists profiles_onboarding_step_check;

alter table public.profiles
  add constraint profiles_onboarding_step_check
  check (onboarding_step in ('language', 'profile', 'tour', 'email', 'finish', 'completed'))
  not valid;

alter table public.profiles
  validate constraint profiles_onboarding_step_check;

commit;
