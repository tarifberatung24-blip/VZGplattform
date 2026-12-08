-- Rollback for 20261208100000_welcome_desk_checklist_due_assignee.sql.
-- Drops only what that migration added. Due dates and assignees are lost.
drop trigger if exists welcome_desk_payroll_handoff_fact_guard on public.extracted_facts;
drop function if exists private.welcome_desk_payroll_handoff_fact_guard();
drop trigger if exists welcome_desk_checklist_assignee_guard on public.welcome_desk_checklist_items;
drop function if exists private.welcome_desk_checklist_assignee_guard();
drop index if exists public.welcome_desk_checklist_due_idx;
drop index if exists public.welcome_desk_checklist_assignee_idx;
alter table public.welcome_desk_checklist_items
  drop column if exists assignee_id,
  drop column if exists due_date;
