/*
EU WORKFORCE WELCOME DESK — READ-ONLY TENANT MAPPING AUDIT
Target: existing production schema before applying PR #250 migration
Repository schema references:
- supabase/migrations/20261112090000_horizon_organizations_rls.sql
- supabase/migrations/20261114140000_welcome_desk_checklist.sql
- supabase/migrations/20261204114500_welcome_desk_hiring_candidates.sql
- supabase/migrations/20261204121500_welcome_desk_site_messages.sql
- supabase/migrations/20261205100000_welcome_desk_organization_access.sql

IMPORTANT:
- This file contains SELECT statements only.
- It does not write, alter, create, delete, or migrate data.
- The PR #250 migration adds welcome_desk_hiring_candidates.organization_id.
  That migration was reported as NOT applied to production, so this audit
  intentionally does not reference that not-yet-present production column.
- Candidate tenant evidence is shown through its existing onboarding_case_id.
- Checklist and site-message tenant evidence is derived from the linked case.
- A matching owner_id or membership is evidence for manual review only;
  it is never treated as sufficient proof for an automatic mapping.
- Do not export names, contacts, message text, documents, or other PII.

Run each SELECT separately in Supabase SQL Editor, using the existing
production project. First inspect query 1 and query 2. Confirm that all six
tables and the referenced columns/constraints exist, and specifically confirm
that welcome_desk_hiring_candidates.organization_id is ABSENT (the PR #250
migration is reported as not applied). If the schema differs, STOP and revise
the audit before running query 3. Do not run any migration as part of this audit.
*/

/* 1. Verify the exact relevant production columns. */
select
  table_name,
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'organizations',
    'organization_members',
    'cases',
    'welcome_desk_checklist_items',
    'welcome_desk_site_messages',
    'welcome_desk_hiring_candidates'
  )
order by table_name, ordinal_position;

/* 2. Verify the actual foreign-key definitions for the relevant tables. */
select
  conrelid::regclass as table_name,
  conname as constraint_name,
  pg_get_constraintdef(oid) as constraint_definition
from pg_constraint
where contype = 'f'
  and conrelid in (
    'public.organizations'::regclass,
    'public.organization_members'::regclass,
    'public.cases'::regclass,
    'public.welcome_desk_checklist_items'::regclass,
    'public.welcome_desk_site_messages'::regclass,
    'public.welcome_desk_hiring_candidates'::regclass
  )
order by table_name::text, constraint_name;

/*
3. List the unmapped Welcome Desk records.
Expected review population from the task context:
3 cases + 18 checklist items + 2 site messages + 1 candidate = 24 rows.

For child records, current_organization_id is the linked case's
organization_id (an inherited/effective value; these child tables do not
store their own organization_id in the pre-PR-250 production schema).

For candidates, current_organization_id is NULL because the column is
introduced by the unapplied PR #250 migration. related_case_organization_id
shows whether an existing linked case provides a possible mapping clue.
*/
with welcome_desk_cases as (
  select
    c.id,
    c.owner_id,
    c.organization_id,
    c.horizon_module,
    c.title
  from public.cases c
  where c.horizon_module = 'unterlagen_erklaeren'
    and c.title like 'Welcome Desk ·%'
),
audit_rows as (
  /* Unmapped canonical cases. */
  select
    'case'::text as record_type,
    c.id as record_id,
    c.owner_id,
    c.organization_id as current_organization_id,
    null::uuid as related_record_id,
    c.id as related_case_id,
    c.owner_id as related_case_owner_id,
    c.organization_id as related_case_organization_id,
    'Canonical Welcome Desk case has organization_id IS NULL'::text as mapping_evidence
  from welcome_desk_cases c
  where c.organization_id is null

  union all

  /* Checklist records inherit tenant evidence from their canonical case. */
  select
    'checklist_item'::text,
    item.id,
    item.owner_id,
    c.organization_id,
    c.id,
    c.id,
    c.owner_id,
    c.organization_id,
    case
      when c.organization_id is null
           and item.owner_id is distinct from c.owner_id
        then 'Linked case has no organization; checklist owner differs from case owner'
      when c.organization_id is null
        then 'Linked canonical case has organization_id IS NULL'
      else 'Checklist owner differs from linked case owner; manual integrity review required'
    end
  from public.welcome_desk_checklist_items item
  join welcome_desk_cases c on c.id = item.case_id
  where c.organization_id is null
     or item.owner_id is distinct from c.owner_id

  union all

  /* Site messages inherit tenant evidence from their canonical case. */
  select
    'site_message'::text,
    message.id,
    message.owner_id,
    c.organization_id,
    c.id,
    c.id,
    c.owner_id,
    c.organization_id,
    case
      when c.organization_id is null
        then 'Linked canonical case has organization_id IS NULL'
      else 'Site-message owner differs from linked case owner; manual integrity review required'
    end
  from public.welcome_desk_site_messages message
  join welcome_desk_cases c on c.id = message.case_id
  where c.organization_id is null
     or message.owner_id is distinct from c.owner_id

  union all

  /*
  Candidate organization_id is not selected here because it is added by
  PR #250 and is not expected to exist before that production migration.
  Include candidates with no usable canonical Welcome Desk case evidence.
  */
  select
    'candidate'::text,
    candidate.id,
    candidate.owner_id,
    null::uuid,
    candidate.onboarding_case_id,
    linked_case.id,
    linked_case.owner_id,
    linked_case.organization_id,
    case
      when candidate.onboarding_case_id is null
        then 'Candidate has no onboarding_case_id; no case-based tenant evidence'
      when linked_case.id is null
        then 'Candidate onboarding_case_id does not resolve to a case'
      when linked_case.horizon_module is distinct from 'unterlagen_erklaeren'
        or linked_case.title not like 'Welcome Desk ·%'
        then 'Candidate is linked to a case that is not a canonical Welcome Desk case'
      when linked_case.organization_id is null
        then 'Linked canonical Welcome Desk case has organization_id IS NULL'
      when candidate.owner_id is distinct from linked_case.owner_id
        then 'Candidate owner differs from linked case owner; manual integrity review required'
      else 'Case-based tenant evidence requires review before any mapping'
    end
  from public.welcome_desk_hiring_candidates candidate
  left join public.cases linked_case
    on linked_case.id = candidate.onboarding_case_id
  where candidate.onboarding_case_id is null
     or linked_case.id is null
     or linked_case.horizon_module is distinct from 'unterlagen_erklaeren'
     or linked_case.title not like 'Welcome Desk ·%'
     or linked_case.organization_id is null
     or candidate.owner_id is distinct from linked_case.owner_id
)
select
  audit_rows.record_type,
  audit_rows.record_id,
  audit_rows.owner_id,
  audit_rows.current_organization_id,
  audit_rows.related_record_id,
  audit_rows.related_case_id,
  audit_rows.related_case_owner_id,
  audit_rows.related_case_organization_id,
  audit_rows.mapping_evidence,
  owner_memberships.memberships as owner_membership_evidence,
  case_owner_memberships.memberships as case_owner_membership_evidence,
  null::uuid as proposed_organization_id,
  'NOT_ASSESSED'::text as confidence,
  'NEEDS_MANUAL_DECISION'::text as decision_status,
  count(*) over (partition by audit_rows.record_type) as records_of_this_type
from audit_rows
left join lateral (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'organization_id', membership.organization_id,
        'role', membership.role
      )
      order by membership.organization_id
    ),
    '[]'::jsonb
  ) as memberships
  from public.organization_members membership
  where membership.user_id = audit_rows.owner_id
) owner_memberships on true
left join lateral (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'organization_id', membership.organization_id,
        'role', membership.role
      )
      order by membership.organization_id
    ),
    '[]'::jsonb
  ) as memberships
  from public.organization_members membership
  where membership.user_id = audit_rows.related_case_owner_id
) case_owner_memberships on true
order by
  case audit_rows.record_type
    when 'case' then 1
    when 'checklist_item' then 2
    when 'site_message' then 3
    when 'candidate' then 4
    else 5
  end,
  audit_rows.record_id;
