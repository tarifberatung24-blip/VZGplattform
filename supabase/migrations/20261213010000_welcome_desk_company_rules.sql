-- Welcome Desk Company Rules: house rules and working conditions reuse the
-- Training Center as read-and-confirm. Same versions, approved translations,
-- assignments and append-only evidence; only the quiz becomes optional, and
-- only for the topic 'company_rules'. Safety instructions keep at least one
-- comprehension question.
--
-- Changes:
--   * welcome_desk_trainings.topic accepts 'company_rules'.
--   * versions and translations accept an empty quiz (0..10 questions).
--   * a guard keeps an empty quiz to 'company_rules' trainings, and keeps a
--     translation's quiz the same length as its version's quiz.
--
-- Additive and idempotent. No row is changed.

create schema if not exists private;

alter table public.welcome_desk_trainings drop constraint if exists welcome_desk_trainings_topic_check;
alter table public.welcome_desk_trainings add constraint welcome_desk_trainings_topic_check
  check (topic in ('safety', 'work_equipment', 'hazardous_substances', 'fire_protection', 'first_aid', 'hygiene', 'other', 'company_rules'));

alter table public.welcome_desk_training_versions drop constraint if exists welcome_desk_training_versions_quiz_check;
alter table public.welcome_desk_training_versions add constraint welcome_desk_training_versions_quiz_check
  check (jsonb_typeof(quiz) = 'array' and jsonb_array_length(quiz) between 0 and 10);

alter table public.welcome_desk_training_translations drop constraint if exists welcome_desk_training_translations_quiz_check;
alter table public.welcome_desk_training_translations add constraint welcome_desk_training_translations_quiz_check
  check (jsonb_typeof(quiz) = 'array' and jsonb_array_length(quiz) between 0 and 10);

-- Versions: an empty quiz only on a read-and-confirm topic.
create or replace function private.welcome_desk_training_version_quiz_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_topic text;
begin
  if jsonb_array_length(new.quiz) = 0 then
    select t.topic into v_topic from public.welcome_desk_trainings t where t.id = new.training_id;
    if v_topic is distinct from 'company_rules' then
      raise exception 'a training needs at least one quiz question' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- Translations: the quiz has as many questions as the version's quiz.
create or replace function private.welcome_desk_training_translation_quiz_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_len integer;
begin
  select jsonb_array_length(v.quiz) into v_len from public.welcome_desk_training_versions v where v.id = new.version_id;
  if v_len is not null and jsonb_array_length(new.quiz) <> v_len then
    raise exception 'a translation must keep the version''s quiz questions' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Trainings: a topic with quiz-less versions cannot become a quiz topic.
create or replace function private.welcome_desk_training_topic_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.topic is distinct from old.topic and new.topic <> 'company_rules'
     and exists (select 1 from public.welcome_desk_training_versions v where v.training_id = new.id and jsonb_array_length(v.quiz) = 0) then
    raise exception 'this training has versions without a quiz; keep the topic company_rules' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_training_version_quiz_guard() from public, anon, authenticated;
revoke all on function private.welcome_desk_training_translation_quiz_guard() from public, anon, authenticated;
revoke all on function private.welcome_desk_training_topic_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_training_versions_quiz_guard on public.welcome_desk_training_versions;
create trigger welcome_desk_training_versions_quiz_guard
  before insert or update of quiz, training_id on public.welcome_desk_training_versions
  for each row execute function private.welcome_desk_training_version_quiz_guard();

drop trigger if exists welcome_desk_training_translations_quiz_guard on public.welcome_desk_training_translations;
create trigger welcome_desk_training_translations_quiz_guard
  before insert or update of quiz, version_id on public.welcome_desk_training_translations
  for each row execute function private.welcome_desk_training_translation_quiz_guard();

drop trigger if exists welcome_desk_trainings_topic_guard on public.welcome_desk_trainings;
create trigger welcome_desk_trainings_topic_guard
  before update of topic on public.welcome_desk_trainings
  for each row execute function private.welcome_desk_training_topic_guard();
