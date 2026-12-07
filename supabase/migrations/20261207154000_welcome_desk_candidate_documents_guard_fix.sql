-- Corrective migration (P0/P1 audit): ensure composite FK target exists and
-- paper-signature guard never allows ready status without human verification.
-- Additive/idempotent. NOT APPLIED to production.

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'welcome_desk_hiring_candidates_id_org_unique'
      and conrelid = 'public.welcome_desk_hiring_candidates'::regclass
  ) then
    alter table public.welcome_desk_hiring_candidates
      add constraint welcome_desk_hiring_candidates_id_org_unique unique (id, organization_id);
  end if;
end;
$$;

create or replace function private.welcome_desk_candidate_document_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  candidate record;
begin
  select c.owner_id, c.organization_id
  into candidate
  from public.welcome_desk_hiring_candidates c
  where c.id = new.candidate_id;
  if not found
     or candidate.organization_id is distinct from new.organization_id
     or new.owner_id is distinct from candidate.owner_id then
    raise exception 'Candidate document tenant or owner mismatch'
      using errcode = '23514';
  end if;
  if new.document_kind = 'paper_signature'
     and new.processing_status = 'ready'
     and (new.paper_signed = false or new.human_verified_by is null or new.human_verified_at is null) then
    raise exception 'Paper signature is not human verified'
      using errcode = '23514';
  end if;
  if new.document_kind = 'paper_signature'
     and (new.human_verified_by is not null or new.human_verified_at is not null)
     and (new.paper_signed = false or new.human_verified_by is null or new.human_verified_at is null) then
    raise exception 'Paper signature verification is incomplete'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_candidate_document_guard() from public, anon, authenticated;
