create table if not exists public.welcome_desk_worker_deadlines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  owner_id uuid not null,
  case_id uuid not null,
  kind text not null check (kind in ('work_permit', 'a1', 'contract_end', 'equal_pay', 'hud')),
  due_date date not null,
  assignment_start date,
  status text not null default 'open' check (status in ('open', 'done', 'dismissed')),
  note text check (char_length(note) <= 500),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint welcome_desk_worker_deadlines_case_owner_fk
    foreign key (case_id, owner_id) references public.cases(id, owner_id) on delete cascade,
  constraint welcome_desk_worker_deadlines_case_kind_key unique (case_id, kind)
);

create index if not exists welcome_desk_worker_deadlines_org_status_due_idx
  on public.welcome_desk_worker_deadlines (organization_id, status, due_date);

alter table public.welcome_desk_worker_deadlines enable row level security;
revoke all on table public.welcome_desk_worker_deadlines from anon, authenticated;
grant select, insert, update, delete on table public.welcome_desk_worker_deadlines to authenticated;
grant all on table public.welcome_desk_worker_deadlines to service_role;

drop policy if exists welcome_desk_worker_deadlines_select
  on public.welcome_desk_worker_deadlines;
create policy welcome_desk_worker_deadlines_select
  on public.welcome_desk_worker_deadlines
  for select to authenticated
  using (
    private.has_org_role(organization_id, array['owner', 'admin', 'member'])
    and exists (
      select 1
      from public.cases c
      where c.id = welcome_desk_worker_deadlines.case_id
        and c.owner_id = welcome_desk_worker_deadlines.owner_id
        and c.organization_id = welcome_desk_worker_deadlines.organization_id
        and c.horizon_module = 'unterlagen_erklaeren'
        and c.title like 'Welcome Desk ·%'
    )
  );

drop policy if exists welcome_desk_worker_deadlines_insert
  on public.welcome_desk_worker_deadlines;
create policy welcome_desk_worker_deadlines_insert
  on public.welcome_desk_worker_deadlines
  for insert to authenticated
  with check (
    private.has_org_role(organization_id, array['owner', 'admin', 'member'])
    and exists (
      select 1
      from public.cases c
      where c.id = welcome_desk_worker_deadlines.case_id
        and c.owner_id = welcome_desk_worker_deadlines.owner_id
        and c.organization_id = welcome_desk_worker_deadlines.organization_id
        and c.horizon_module = 'unterlagen_erklaeren'
        and c.title like 'Welcome Desk ·%'
    )
  );

drop policy if exists welcome_desk_worker_deadlines_update
  on public.welcome_desk_worker_deadlines;
create policy welcome_desk_worker_deadlines_update
  on public.welcome_desk_worker_deadlines
  for update to authenticated
  using (
    private.has_org_role(organization_id, array['owner', 'admin', 'member'])
    and exists (
      select 1
      from public.cases c
      where c.id = welcome_desk_worker_deadlines.case_id
        and c.owner_id = welcome_desk_worker_deadlines.owner_id
        and c.organization_id = welcome_desk_worker_deadlines.organization_id
        and c.horizon_module = 'unterlagen_erklaeren'
        and c.title like 'Welcome Desk ·%'
    )
  )
  with check (
    private.has_org_role(organization_id, array['owner', 'admin', 'member'])
    and exists (
      select 1
      from public.cases c
      where c.id = welcome_desk_worker_deadlines.case_id
        and c.owner_id = welcome_desk_worker_deadlines.owner_id
        and c.organization_id = welcome_desk_worker_deadlines.organization_id
        and c.horizon_module = 'unterlagen_erklaeren'
        and c.title like 'Welcome Desk ·%'
    )
  );

drop policy if exists welcome_desk_worker_deadlines_delete
  on public.welcome_desk_worker_deadlines;
create policy welcome_desk_worker_deadlines_delete
  on public.welcome_desk_worker_deadlines
  for delete to authenticated
  using (
    private.has_org_role(organization_id, array['owner', 'admin'])
    and exists (
      select 1
      from public.cases c
      where c.id = welcome_desk_worker_deadlines.case_id
        and c.owner_id = welcome_desk_worker_deadlines.owner_id
        and c.organization_id = welcome_desk_worker_deadlines.organization_id
        and c.horizon_module = 'unterlagen_erklaeren'
        and c.title like 'Welcome Desk ·%'
    )
  );
