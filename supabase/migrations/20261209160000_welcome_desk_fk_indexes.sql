-- Audit L7: cover the Welcome Desk foreign keys that had no index, and drop the
-- duplicate cases index. Index-only change: no data, grants or policies touched.
-- `if not exists` / `if exists` keep it idempotent on a partially indexed database.

create index if not exists welcome_desk_checklist_updated_by_idx
  on public.welcome_desk_checklist_items(updated_by);

create index if not exists welcome_desk_candidate_documents_owner_idx
  on public.welcome_desk_candidate_documents(owner_id);
create index if not exists welcome_desk_candidate_documents_created_by_idx
  on public.welcome_desk_candidate_documents(created_by);
create index if not exists welcome_desk_candidate_documents_verified_by_idx
  on public.welcome_desk_candidate_documents(human_verified_by);
create index if not exists welcome_desk_candidate_documents_candidate_org_idx
  on public.welcome_desk_candidate_documents(candidate_id, organization_id);

create index if not exists welcome_desk_candidate_agent_events_actor_idx
  on public.welcome_desk_candidate_agent_events(actor_id);

create index if not exists welcome_desk_notifications_candidate_idx
  on public.welcome_desk_notifications(candidate_id);

create index if not exists welcome_desk_site_messages_case_owner_idx
  on public.welcome_desk_site_messages(case_id, owner_id);

create index if not exists welcome_desk_hiring_onboarding_case_owner_idx
  on public.welcome_desk_hiring_candidates(onboarding_case_id, owner_id);

create index if not exists welcome_desk_invites_case_owner_idx
  on public.welcome_desk_invites(case_id, owner_id);

-- `cases_owner_module_idx` (20261204113000) duplicates `cases_owner_horizon_module_idx`
-- (20260919150000): same table, same columns (owner_id, horizon_module).
drop index if exists public.cases_owner_module_idx;
