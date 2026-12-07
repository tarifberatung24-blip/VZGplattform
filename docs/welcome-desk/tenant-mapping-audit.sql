-- WD-03: read-only tenant mapping preflight.
-- PRODUCTION_UNVERIFIED: do not run against production without explicit owner approval.
-- Execute only in an explicitly approved disposable or production-read-only session.
-- This file contains SELECT statements only. It must not insert, update, or delete.
-- It intentionally returns identifiers and counts, never names, contact data,
-- CV/document content, message text, or extracted health data.
-- Canonical boundary: organization_id (tenant) + case_id (case spine) only.

-- 1. Welcome Desk candidates without an assigned canonical organization.
select
  id as candidate_id,
  owner_id,
  onboarding_case_id,
  stage,
  created_at
from public.welcome_desk_hiring_candidates
where organization_id is null
order by created_at;

-- 2. Linked candidate/case organization conflicts.
select
  candidate.id as candidate_id,
  candidate.organization_id as candidate_organization_id,
  candidate.onboarding_case_id,
  candidate_case.organization_id as case_organization_id,
  candidate_case.owner_id as case_owner_id
from public.welcome_desk_hiring_candidates candidate
join public.cases candidate_case
  on candidate_case.id = candidate.onboarding_case_id
where candidate.organization_id is distinct from candidate_case.organization_id;

-- 3. Canonical organization membership coverage for candidate owners.
select
  candidate.organization_id,
  candidate.owner_id,
  count(*) as candidate_count,
  bool_or(member.user_id is not null) as candidate_owner_has_membership
from public.welcome_desk_hiring_candidates candidate
left join public.organization_members member
  on member.organization_id = candidate.organization_id
 and member.user_id = candidate.owner_id
where candidate.organization_id is not null
group by candidate.organization_id, candidate.owner_id
order by candidate.organization_id, candidate.owner_id;

-- 4. Candidates linked to cases outside canonical Welcome Desk module boundaries.
select
  candidate.id as candidate_id,
  candidate.organization_id,
  candidate.onboarding_case_id,
  candidate_case.horizon_module,
  candidate_case.title
from public.welcome_desk_hiring_candidates candidate
join public.cases candidate_case
  on candidate_case.id = candidate.onboarding_case_id
where candidate_case.horizon_module is distinct from 'unterlagen_erklaeren'
   or candidate_case.title not like 'Welcome Desk ·%';

-- 5. Count-only summary. Do not treat counts as a completed mapping.
select
  count(*) filter (where organization_id is null) as candidates_without_org,
  count(*) filter (where organization_id is not null) as candidates_with_org,
  count(*) as candidate_total
from public.welcome_desk_hiring_candidates;

