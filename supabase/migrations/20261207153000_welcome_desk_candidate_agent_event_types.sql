-- Extend candidate agent event types for WD-06 extraction/delete audit. Additive, NOT APPLIED.

alter table public.welcome_desk_candidate_agent_events
  drop constraint if exists welcome_desk_candidate_agent_events_type_check;

alter table public.welcome_desk_candidate_agent_events
  add constraint welcome_desk_candidate_agent_events_type_check
  check (event_type in (
    'document_uploaded',
    'document_verified',
    'document_extracted',
    'document_deleted',
    'review_requested',
    'review_approved',
    'review_rejected'
  ));
