-- Rollback for 20261212200000_welcome_desk_training_center.sql.
-- Drops the Training Center tables (including the completion evidence) and their
-- trigger functions. Export the evidence first if it must be kept.
drop table if exists public.welcome_desk_training_attempts;
drop table if exists public.welcome_desk_training_assignments;
drop table if exists public.welcome_desk_training_translations;
drop table if exists public.welcome_desk_training_versions;
drop table if exists public.welcome_desk_trainings;
drop function if exists private.welcome_desk_training_assignment_guard();
drop function if exists private.welcome_desk_training_translation_guard();
drop function if exists private.welcome_desk_training_version_guard();
drop function if exists private.welcome_desk_training_guard();
drop function if exists private.welcome_desk_training_touch();
