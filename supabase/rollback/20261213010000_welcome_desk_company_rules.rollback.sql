-- Rollback for 20261213010000_welcome_desk_company_rules.sql.
-- Restores the Training Center checks. They are added NOT VALID so the rollback
-- does not fail (or delete anything) when company rules without a quiz exist;
-- new writes are checked again. No row is changed.

drop trigger if exists welcome_desk_trainings_topic_guard on public.welcome_desk_trainings;
drop trigger if exists welcome_desk_training_translations_quiz_guard on public.welcome_desk_training_translations;
drop trigger if exists welcome_desk_training_versions_quiz_guard on public.welcome_desk_training_versions;
drop function if exists private.welcome_desk_training_topic_guard();
drop function if exists private.welcome_desk_training_translation_quiz_guard();
drop function if exists private.welcome_desk_training_version_quiz_guard();

alter table public.welcome_desk_training_translations drop constraint if exists welcome_desk_training_translations_quiz_check;
alter table public.welcome_desk_training_translations add constraint welcome_desk_training_translations_quiz_check
  check (jsonb_typeof(quiz) = 'array' and jsonb_array_length(quiz) between 1 and 10) not valid;

alter table public.welcome_desk_training_versions drop constraint if exists welcome_desk_training_versions_quiz_check;
alter table public.welcome_desk_training_versions add constraint welcome_desk_training_versions_quiz_check
  check (jsonb_typeof(quiz) = 'array' and jsonb_array_length(quiz) between 1 and 10) not valid;

alter table public.welcome_desk_trainings drop constraint if exists welcome_desk_trainings_topic_check;
alter table public.welcome_desk_trainings add constraint welcome_desk_trainings_topic_check
  check (topic in ('safety', 'work_equipment', 'hazardous_substances', 'fire_protection', 'first_aid', 'hygiene', 'other')) not valid;
