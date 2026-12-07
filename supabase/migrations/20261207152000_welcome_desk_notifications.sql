-- Welcome Desk in-app notifications (WD-06). Additive only, NOT APPLIED to production.

create table if not exists public.welcome_desk_notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  candidate_id uuid references public.welcome_desk_hiring_candidates(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('review_requested', 'review_decided', 'document_status', 'onboarding_status')),
  title text not null,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 200),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint welcome_desk_notifications_recipient_dedupe unique (recipient_user_id, dedupe_key)
);

create index if not exists welcome_desk_notifications_recipient_idx
  on public.welcome_desk_notifications(recipient_user_id, created_at desc);
create index if not exists welcome_desk_notifications_org_idx
  on public.welcome_desk_notifications(organization_id, created_at desc);

alter table public.welcome_desk_notifications enable row level security;

drop policy if exists welcome_desk_notifications_select_recipient on public.welcome_desk_notifications;
create policy welcome_desk_notifications_select_recipient
on public.welcome_desk_notifications
for select to authenticated
using ((select auth.uid()) = recipient_user_id);

drop policy if exists welcome_desk_notifications_select_org_admin on public.welcome_desk_notifications;
create policy welcome_desk_notifications_select_org_admin
on public.welcome_desk_notifications
for select to authenticated
using (
  exists (
    select 1 from public.organization_members m
    where m.organization_id = welcome_desk_notifications.organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'admin')
  )
);

revoke all on table public.welcome_desk_notifications from anon;
revoke all on table public.welcome_desk_notifications from authenticated;
grant select on table public.welcome_desk_notifications to authenticated;
grant all on table public.welcome_desk_notifications to service_role;
