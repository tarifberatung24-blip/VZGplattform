-- Add human verification note for candidate document reviews (WD-05).
-- Additive only. No production execution in this task.

alter table public.welcome_desk_candidate_documents
  add column if not exists human_verification_note text;

alter table public.welcome_desk_candidate_documents
  drop constraint if exists welcome_desk_candidate_documents_verification_note_len;

alter table public.welcome_desk_candidate_documents
  add constraint welcome_desk_candidate_documents_verification_note_len
  check (human_verification_note is null or char_length(human_verification_note) <= 500);
