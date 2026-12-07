/*
HORIZON EU-WORKFORCE — POST-MIGRATION TENANT RECONCILIATION
Target: current Production schema after migration 20261205100000_welcome_desk_organization_access.sql
Mode: READ ONLY. This file contains SELECT statements only.

Run query 1 first. Stop if any required table or column is missing.
Run query 2 to inspect the available tenant inventory.
Run query 3 to list only records requiring review.

Privacy:
- Query 3 returns record UUIDs, owner UUIDs and organization-membership evidence only.
- It does not select candidate names, contacts, message content, documents or OCR text.
- Do not commit the row-level query output to Git or export it outside the approved review process.
- Owner membership is evidence for a human decision, never automatic proof of tenant assignment.
- proposed_organization_id is intentionally NULL for every row.
- Never run UPDATE/INSERT/DELETE based on this report alone.
*/

/* 1. Production schema preflight: verify canonical tenant and Welcome Desk columns. */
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

/* 2. Inventory: actual target organizations, memberships and Welcome Desk records. */
select 'organizations'::text as entity, count(*)::integer as row_count
from public.organizations
union all
select 'organization_members', count(*)::integer
from public.organization_members
union all
select 'welcome_desk_cases',
       count(*)::integer
from public.cases
where horizon_module = 'unterlagen_erklaeren'
  and title like 'Welcome Desk ·%'
union all
select 'welcome_desk_checklist_items', count(*)::integer
from public.welcome_desk_checklist_items item
where exists (
  select 1
  from public.cases c
  where c.id = item.case_id
    and c.horizon_module = 'unterlagen_erklaeren'
    and c.title like 'Welcome Desk ·%'
)
union all
select 'welcome_desk_site_messages', count(*)::integer
from public.welcome_desk_site_messages message
where exists (
  select 1
  from public.cases c
  where c.id = message.case_id
    and c.horizon_module = 'unterlagen_erklaeren'
    and c.title like 'Welcome Desk ·%'
)
union all
select 'welcome_desk_hiring_candidates', count(*)::integer
from public.welcome_desk_hiring_candidates;

/* 3. Row-level reconciliation evidence. Keep the result inside the approved review process. */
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
  select
    'case'::text as record_type,
    c.id as record_id,
    c.owner_id,
    c.organization_id as current_organization_id,
    null::uuid as related_record_id,
    c.id as related_case_id,
    c.owner_id as related_case_owner_id,
    c.organization_id as related_case_organization_id,
    case
      when c.organization_id is null then 'CASE_ORGANIZATION_MISSING'
      else 'CASE_OWNER_NOT_MEMBER_OF_ORGANIZATION'
    end as finding_code,
    c.created_at as record_created_at
  from welcome_desk_cases c
  where c.organization_id is null
     or not exists (
       select 1
       from public.organization_members membership
       where membership.organization_id = c.organization_id
         and membership.user_id = c.owner_id
     )

  union all

  select
    'checklist_item',
    item.id,
    item.owner_id,
    c.organization_id,
    item.case_id,
    c.id,
    c.owner_id,
    c.organization_id,
    case
      when item.owner_id is distinct from c.owner_id then 'CHECKLIST_OWNER_CASE_MISMATCH'
      when c.organization_id is null then 'CHECKLIST_CASE_ORGANIZATION_MISSING'
      else 'CHECKLIST_OWNER_NOT_MEMBER_OF_ORGANIZATION'
    end,
    item.created_at
  from public.welcome_desk_checklist_items item
  join welcome_desk_cases c on c.id = item.case_id
  where c.organization_id is null
     or item.owner_id is distinct from c.owner_id
     or not exists (
       select 1
       from public.organization_members membership
       where membership.organization_id = c.organization_id
         and membership.user_id = item.owner_id
     )

  union all

  select
    'site_message',
    message.id,
    message.owner_id,
    c.organization_id,
    message.case_id,
    c.id,
    c.owner_id,
    c.organization_id,
    case
      when message.owner_id is distinct from c.owner_id then 'MESSAGE_OWNER_CASE_MISMATCH'
      when c.organization_id is null then 'MESSAGE_CASE_ORGANIZATION_MISSING'
      else 'MESSAGE_OWNER_NOT_MEMBER_OF_ORGANIZATION'
    end,
    message.created_at
  from public.welcome_desk_site_messages message
  join welcome_desk_cases c on c.id = message.case_id
  where c.organization_id is null
     or message.owner_id is distinct from c.owner_id
     or not exists (
       select 1
       from public.organization_members membership
       where membership.organization_id = c.organization_id
         and membership.user_id = message.owner_id
     )

  union all

  select
    'candidate',
    candidate.id,
    candidate.owner_id,
    candidate.organization_id,
    candidate.onboarding_case_id,
    linked_case.id,
    linked_case.owner_id,
    linked_case.organization_id,
    case
      when candidate.organization_id is null then 'CANDIDATE_ORGANIZATION_MISSING'
      when candidate.onboarding_case_id is not null and linked_case.id is null then 'CANDIDATE_LINKED_CASE_NOT_FOUND'
      when candidate.onboarding_case_id is not null
        and (
          linked_case.horizon_module is distinct from 'unterlagen_erklaeren'
          or linked_case.title not like 'Welcome Desk ·%'
        ) then 'CANDIDATE_LINKED_CASE_NOT_WELCOME_DESK'
      when candidate.onboarding_case_id is not null
        and linked_case.organization_id is distinct from candidate.organization_id then 'CANDIDATE_CASE_ORGANIZATION_MISMATCH'
      else 'CANDIDATE_OWNER_NOT_OWNER_ADMIN_OF_ORGANIZATION'
    end,
    candidate.created_at
  from public.welcome_desk_hiring_candidates candidate
  left join public.cases linked_case on linked_case.id = candidate.onboarding_case_id
  where candidate.organization_id is null
     or (
       candidate.onboarding_case_id is not null
       and (
         linked_case.id is null
         or linked_case.horizon_module is distinct from 'unterlagen_erklaeren'
         or linked_case.title not like 'Welcome Desk ·%'
         or linked_case.organization_id is distinct from candidate.organization_id
       )
     )
     or (
       candidate.organization_id is not null
       and not exists (
         select 1
         from public.organization_members membership
         where membership.organization_id = candidate.organization_id
           and membership.user_id = candidate.owner_id
           and membership.role in ('owner', 'admin')
       )
     )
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
  audit_rows.finding_code,
  coalesce(owner_memberships.memberships, '[]'::jsonb) as owner_membership_evidence,
  coalesce(case_owner_memberships.memberships, '[]'::jsonb) as related_case_owner_membership_evidence,
  null::uuid as proposed_organization_id,
  'NOT_ASSESSED'::text as confidence,
  'NEEDS_MANUAL_DECISION'::text as decision_status,
  audit_rows.record_created_at
from audit_rows
left join lateral (
  select jsonb_agg(
    jsonb_build_object(
      'organization_id', membership.organization_id,
      'role', membership.role
    )
    order by membership.organization_id
  ) as memberships
  from public.organization_members membership
  where membership.user_id = audit_rows.owner_id
) owner_memberships on true
left join lateral (
  select jsonb_agg(
    jsonb_build_object(
      'organization_id', membership.organization_id,
      'role', membership.role
    )
    order by membership.organization_id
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
  audit_rows.record_created_at,
  audit_rows.record_id;
