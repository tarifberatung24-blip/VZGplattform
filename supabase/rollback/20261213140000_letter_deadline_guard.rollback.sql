-- Rollback for 20261213140000_letter_deadline_guard.sql.
-- Removes the letter reminders (they are regenerated if the migration is applied
-- again), restores the original kind check and drops the done/date table.
delete from public.user_notifications
where kind in ('letter_deadline_7', 'letter_deadline_2', 'letter_deadline_0', 'letter_deadline_missed');

alter table public.user_notifications drop constraint if exists user_notifications_kind_check;
alter table public.user_notifications
  add constraint user_notifications_kind_check
  check (kind in ('first_win', 'report_day14', 'report_monthly', 'inactive_nudge', 'deadline_30', 'deadline_7'));

drop table if exists public.letter_deadline_status;
