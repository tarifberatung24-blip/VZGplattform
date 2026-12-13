-- Welcome Desk Document Center: the employer shares a document (employment
-- contract, annex, tariff contract, company policy, payslip, certificate) with
-- one worker; the worker opens it through their invite link and confirms
-- receipt. The confirmation time is recorded by the server only.
--
-- The file itself stays in the canonical `source_documents` table and the
-- private `source-documents` bucket (same owner/case path rule as every other
-- case document). This table only adds who shared it, what it is, and the
-- receipt confirmation.
--
-- Tenant boundary: organization_id must match the case's organization; staff
-- (owner/admin/member) read and share within their organization; only
-- owner/admin withdraw, and only before receipt was confirmed. Workers have no
-- table access: the worker page verifies the invite token server-side and uses
-- the service role, scoped to the token's case.
--
-- Additive and idempotent. No existing table, row or policy is changed.

create schema if not exists private;

create table if not exists public.welcome_desk_shared_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  case_id uuid not null references public.cases (id) on delete cascade,
  owner_id uuid not null,
  document_id uuid not null references public.source_documents (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  kind text not null default 'other'
    check (kind in ('contract', 'annex', 'tariff', 'policy', 'payslip', 'certificate', 'other')),
  requires_ack boolean not null default true,
  shared_by uuid references auth.users (id) on delete set null,
  shared_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  constraint welcome_desk_shared_documents_document_key unique (document_id)
);

create index if not exists welcome_desk_shared_documents_case_idx
  on public.welcome_desk_shared_documents (case_id, shared_at desc);
create index if not exists welcome_desk_shared_documents_org_idx
  on public.welcome_desk_shared_documents (organization_id, shared_at desc);
create index if not exists welcome_desk_shared_documents_shared_by_idx
  on public.welcome_desk_shared_documents (shared_by);

-- Identity is fixed; a session user cannot set or change the receipt time.
create or replace function private.welcome_desk_shared_document_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session boolean := current_user in ('anon', 'authenticated');
begin
  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.source_documents d
      where d.id = new.document_id and d.case_id = new.case_id and d.owner_id = new.owner_id
    ) then
      raise exception 'document does not belong to this case' using errcode = '42501';
    end if;
    if v_session then
      new.shared_by := (select auth.uid());
      new.shared_at := now();
      new.acknowledged_at := null;
    end if;
  else
    if new.organization_id <> old.organization_id or new.case_id <> old.case_id
       or new.owner_id <> old.owner_id or new.document_id <> old.document_id then
      raise exception 'shared document identity is immutable' using errcode = '42501';
    end if;
    if v_session and new.acknowledged_at is distinct from old.acknowledged_at then
      raise exception 'receipt is recorded by the server only' using errcode = '42501';
    end if;
    if old.acknowledged_at is not null and new.acknowledged_at is distinct from old.acknowledged_at then
      raise exception 'a confirmed receipt is final' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_shared_document_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_shared_documents_guard on public.welcome_desk_shared_documents;
create trigger welcome_desk_shared_documents_guard
  before insert or update on public.welcome_desk_shared_documents
  for each row execute function private.welcome_desk_shared_document_guard();

alter table public.welcome_desk_shared_documents enable row level security;

revoke all on table public.welcome_desk_shared_documents from anon, authenticated;
grant all on table public.welcome_desk_shared_documents to service_role;
grant select on table public.welcome_desk_shared_documents to authenticated;
grant insert (id, organization_id, case_id, owner_id, document_id, title, kind, requires_ack) on table public.welcome_desk_shared_documents to authenticated;
grant update (title, kind) on table public.welcome_desk_shared_documents to authenticated;
grant delete on table public.welcome_desk_shared_documents to authenticated;

drop policy if exists welcome_desk_shared_documents_staff_select on public.welcome_desk_shared_documents;
create policy welcome_desk_shared_documents_staff_select on public.welcome_desk_shared_documents
  for select to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']));

drop policy if exists welcome_desk_shared_documents_staff_insert on public.welcome_desk_shared_documents;
create policy welcome_desk_shared_documents_staff_insert on public.welcome_desk_shared_documents
  for insert to authenticated
  with check (
    private.has_org_role(organization_id, array['owner', 'admin', 'member'])
    and exists (
      select 1
      from public.cases c
      where c.id = welcome_desk_shared_documents.case_id
        and c.owner_id = welcome_desk_shared_documents.owner_id
        and c.organization_id = welcome_desk_shared_documents.organization_id
        and c.horizon_module = 'unterlagen_erklaeren'
        and c.title like 'Welcome Desk ·%'
    )
  );

drop policy if exists welcome_desk_shared_documents_staff_update on public.welcome_desk_shared_documents;
create policy welcome_desk_shared_documents_staff_update on public.welcome_desk_shared_documents
  for update to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']))
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));

-- A confirmed receipt is evidence: only an unconfirmed share can be withdrawn.
drop policy if exists welcome_desk_shared_documents_admin_delete on public.welcome_desk_shared_documents;
create policy welcome_desk_shared_documents_admin_delete on public.welcome_desk_shared_documents
  for delete to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin']) and acknowledged_at is null);
