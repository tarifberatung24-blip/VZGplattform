-- Letter deadline guard: HORIZON reminds a user before the deadline of a letter
-- it explained, until the user marks the letter as done.
--
-- 1. `letter_deadline_status`: one row per letter, written by the owner only.
--    `done_at` stops the reminders; `override_date` is the date the user
--    corrected (a blurry photo can read wrong). No letter content is stored.
-- 2. `user_notifications.kind`: four new reminder kinds. The reminders are
--    computed on the server from the stored explanation; their payload holds
--    the document id, the date and the sender type only.
--
-- Additive: one new table; the kind check is replaced by a wider one that
-- still accepts every existing value. No row is changed or deleted.

create table if not exists public.letter_deadline_status (
  document_id uuid primary key references public.documents (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  done_at timestamptz,
  override_date date,
  updated_at timestamptz not null default now()
);

create index if not exists letter_deadline_status_user_idx
  on public.letter_deadline_status (user_id);

alter table public.letter_deadline_status enable row level security;

-- The owner of the household that holds the document, and nobody else.
drop policy if exists letter_deadline_status_owner_select on public.letter_deadline_status;
create policy letter_deadline_status_owner_select
on public.letter_deadline_status
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists letter_deadline_status_owner_insert on public.letter_deadline_status;
create policy letter_deadline_status_owner_insert
on public.letter_deadline_status
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.documents d
    join public.households h on h.id = d.household_id
    where d.id = document_id and h.owner_id = (select auth.uid())
  )
);

drop policy if exists letter_deadline_status_owner_update on public.letter_deadline_status;
create policy letter_deadline_status_owner_update
on public.letter_deadline_status
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

revoke all on table public.letter_deadline_status from anon;
revoke all on table public.letter_deadline_status from authenticated;
grant select, insert on table public.letter_deadline_status to authenticated;
grant update (done_at, override_date, updated_at) on table public.letter_deadline_status to authenticated;

-- Replace the kind check (named by Postgres when the table was created) with
-- one that also accepts the letter reminders.
do $$
declare
  v_name text;
begin
  for v_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.user_notifications'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%kind%'
  loop
    execute format('alter table public.user_notifications drop constraint %I', v_name);
  end loop;
end $$;

alter table public.user_notifications
  add constraint user_notifications_kind_check
  check (kind in (
    'first_win', 'report_day14', 'report_monthly', 'inactive_nudge', 'deadline_30', 'deadline_7',
    'letter_deadline_7', 'letter_deadline_2', 'letter_deadline_0', 'letter_deadline_missed'
  ));
