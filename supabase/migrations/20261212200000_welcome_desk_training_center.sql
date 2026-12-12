-- Welcome Desk Training Center: multilingual safety instructions with an
-- auditable completion trail (documents instructions under § 12 ArbSchG and
-- § 12 BetrSichV; it does not replace the employer's own instruction duty).
--
-- Flow: a staff member writes or pastes an instruction (usually German) with a
-- short comprehension quiz -> a translation per worker language is drafted
-- (manually, or by AI only when the operator enabled it) -> an owner/admin
-- approves each language -> the training is assigned to Welcome Desk worker
-- cases -> the worker reads it in their language through their invite link and
-- answers the quiz -> the server records version, language, text hash, answers,
-- score and time in an append-only attempt row.
--
-- Tables:
--   welcome_desk_trainings              one training per organization topic
--   welcome_desk_training_versions      immutable source text + quiz per version
--   welcome_desk_training_translations  per-language text, approved by owner/admin
--   welcome_desk_training_assignments   one task per worker case and cycle
--   welcome_desk_training_attempts      append-only evidence, service role writes
--
-- The guards run as SECURITY INVOKER so they see the caller's role (a session
-- user vs the service role) and read parent rows through the caller's RLS.
--
-- Tenant boundary: every row carries organization_id. It is inherited from the
-- parent row by trigger, so a client cannot attach a row to another tenant.
-- Staff (owner/admin/member) read and write their organization's rows; only
-- owner/admin approve a translation or delete. Workers have no direct table
-- access: the worker page verifies the invite token server-side and uses the
-- service role, scoped to the token's case.
--
-- Additive and idempotent. No existing table, row or policy is changed.

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- tables
-- ---------------------------------------------------------------------------
create table if not exists public.welcome_desk_trainings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  topic text not null default 'safety'
    check (topic in ('safety', 'work_equipment', 'hazardous_substances', 'fire_protection', 'first_aid', 'hygiene', 'other')),
  legal_basis text not null default 'arbschg_12'
    check (legal_basis in ('arbschg_12', 'betrsichv_12', 'gefstoffv_14', 'other')),
  recurrence_months integer check (recurrence_months is null or recurrence_months between 1 and 36),
  pass_percent integer not null default 80 check (pass_percent between 50 and 100),
  current_version integer not null default 1 check (current_version >= 1),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.welcome_desk_training_versions (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.welcome_desk_trainings(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  version integer not null check (version >= 1),
  source_language text not null check (source_language in ('de', 'bg', 'ro', 'pl', 'uk', 'en', 'tr')),
  detected_language text check (detected_language is null or detected_language in ('de', 'bg', 'ro', 'pl', 'uk', 'en', 'tr')),
  source_title text not null check (char_length(btrim(source_title)) between 1 and 200),
  source_body text not null check (char_length(btrim(source_body)) between 1 and 40000),
  -- [{ "question": text, "options": [text, ...], "correct": int }], validated by the app.
  quiz jsonb not null check (jsonb_typeof(quiz) = 'array' and jsonb_array_length(quiz) between 1 and 10),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint welcome_desk_training_versions_training_version_key unique (training_id, version)
);

create table if not exists public.welcome_desk_training_translations (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.welcome_desk_training_versions(id) on delete cascade,
  training_id uuid not null references public.welcome_desk_trainings(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  language text not null check (language in ('de', 'bg', 'ro', 'pl', 'uk', 'en', 'tr')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 60000),
  -- [{ "question": text, "options": [text, ...] }]; never carries the answer key.
  quiz jsonb not null check (jsonb_typeof(quiz) = 'array' and jsonb_array_length(quiz) between 1 and 10),
  origin text not null default 'manual' check (origin in ('source', 'manual', 'ai_draft')),
  status text not null default 'draft' check (status in ('draft', 'approved')),
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  content_sha256 text not null default '' ,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint welcome_desk_training_translations_version_language_key unique (version_id, language),
  constraint welcome_desk_training_translations_approval_check check ((status = 'approved') = (approved_at is not null))
);

create table if not exists public.welcome_desk_training_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  training_id uuid not null references public.welcome_desk_trainings(id) on delete cascade,
  -- NO ACTION (not cascade): a version that has evidence cannot be deleted on its own.
  version_id uuid not null references public.welcome_desk_training_versions(id),
  case_id uuid not null,
  owner_id uuid not null,
  language text not null check (language in ('de', 'bg', 'ro', 'pl', 'uk', 'en', 'tr')),
  status text not null default 'open' check (status in ('open', 'passed', 'failed')),
  due_date date,
  attempts integer not null default 0 check (attempts >= 0),
  score_percent integer check (score_percent is null or score_percent between 0 and 100),
  completed_at timestamptz,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint welcome_desk_training_assignments_case_owner_fk
    foreign key (case_id, owner_id) references public.cases(id, owner_id) on delete cascade
);

-- One open task per worker and version. A repeat instruction (yearly, § 12 BetrSichV)
-- is a new row once the previous one is closed, so earlier evidence stays.
create unique index if not exists welcome_desk_training_assignments_open_key
  on public.welcome_desk_training_assignments (version_id, case_id)
  where status = 'open';

create table if not exists public.welcome_desk_training_attempts (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.welcome_desk_training_assignments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  training_id uuid not null,
  version_id uuid not null,
  version integer not null check (version >= 1),
  translation_id uuid,
  language text not null check (language in ('de', 'bg', 'ro', 'pl', 'uk', 'en', 'tr')),
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  answers jsonb not null check (jsonb_typeof(answers) = 'array'),
  score_percent integer not null check (score_percent between 0 and 100),
  passed boolean not null,
  confirmed_read boolean not null check (confirmed_read),
  created_at timestamptz not null default now()
);

create index if not exists welcome_desk_trainings_org_idx
  on public.welcome_desk_trainings (organization_id, status);
create index if not exists welcome_desk_training_versions_org_idx
  on public.welcome_desk_training_versions (organization_id);
create index if not exists welcome_desk_training_translations_training_idx
  on public.welcome_desk_training_translations (training_id);
create index if not exists welcome_desk_training_translations_org_idx
  on public.welcome_desk_training_translations (organization_id);
create index if not exists welcome_desk_training_assignments_org_status_idx
  on public.welcome_desk_training_assignments (organization_id, status, due_date);
create index if not exists welcome_desk_training_assignments_training_idx
  on public.welcome_desk_training_assignments (training_id);
create index if not exists welcome_desk_training_assignments_case_idx
  on public.welcome_desk_training_assignments (case_id, owner_id);
create index if not exists welcome_desk_training_attempts_assignment_idx
  on public.welcome_desk_training_attempts (assignment_id, created_at);
create index if not exists welcome_desk_training_attempts_org_idx
  on public.welcome_desk_training_attempts (organization_id);

-- ---------------------------------------------------------------------------
-- integrity triggers
-- ---------------------------------------------------------------------------
create or replace function private.welcome_desk_training_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

-- Trainings: the tenant never changes after creation.
create or replace function private.welcome_desk_training_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.organization_id <> old.organization_id then
    raise exception 'welcome_desk_trainings.organization_id is immutable' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and current_user in ('anon', 'authenticated') then
    new.created_by := (select auth.uid());
  end if;
  return new;
end;
$$;

-- Versions: tenant inherited from the training; text frozen once assigned.
create or replace function private.welcome_desk_training_version_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select t.organization_id into v_org from public.welcome_desk_trainings t where t.id = new.training_id;
  if v_org is null then
    raise exception 'training not found' using errcode = '42501';
  end if;
  new.organization_id := v_org;
  if tg_op = 'INSERT' and current_user in ('anon', 'authenticated') then
    new.created_by := (select auth.uid());
  end if;
  if tg_op = 'UPDATE' then
    if new.training_id <> old.training_id or new.version <> old.version then
      raise exception 'training version identity is immutable' using errcode = '42501';
    end if;
    if exists (select 1 from public.welcome_desk_training_assignments a where a.version_id = old.id)
       and (new.source_body is distinct from old.source_body
         or new.source_title is distinct from old.source_title
         or new.quiz is distinct from old.quiz
         or new.source_language is distinct from old.source_language) then
      raise exception 'an assigned training version is immutable; create a new version' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Translations: tenant inherited from the version; approval only by owner/admin;
-- approved text frozen once the version is assigned; content hash computed here.
create or replace function private.welcome_desk_training_translation_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_training uuid;
  v_org uuid;
  v_session boolean := current_user in ('anon', 'authenticated');
  v_changed boolean;
begin
  select v.training_id, v.organization_id into v_training, v_org
  from public.welcome_desk_training_versions v where v.id = new.version_id;
  if v_org is null then
    raise exception 'training version not found' using errcode = '42501';
  end if;
  new.training_id := v_training;
  new.organization_id := v_org;

  if tg_op = 'INSERT' and v_session then
    new.created_by := (select auth.uid());
  end if;

  if tg_op = 'UPDATE' then
    if new.version_id <> old.version_id or new.language <> old.language then
      raise exception 'translation identity is immutable' using errcode = '42501';
    end if;
    v_changed := new.title is distinct from old.title
      or new.body is distinct from old.body
      or new.quiz is distinct from old.quiz;
    if old.status = 'approved'
       and exists (select 1 from public.welcome_desk_training_assignments a where a.version_id = old.version_id)
       and (v_changed or new.status <> 'approved') then
      raise exception 'an approved translation of an assigned version is immutable; create a new version' using errcode = '42501';
    end if;
    -- Editing an approved text withdraws the approval: a human must review again.
    if v_changed and old.status = 'approved' then
      new.status := 'draft';
    end if;
  end if;

  if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
    if v_session and not private.has_org_role(v_org, array['owner', 'admin']) then
      raise exception 'only an owner or admin may approve a training translation' using errcode = '42501';
    end if;
    new.approved_by := case when v_session then (select auth.uid()) else new.approved_by end;
    new.approved_at := pg_catalog.now();
  elsif new.status = 'draft' then
    new.approved_by := null;
    new.approved_at := null;
  elsif tg_op = 'UPDATE' then
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
  end if;

  new.content_sha256 := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(new.title || E'\n' || new.body || E'\n' || new.quiz::text, 'UTF8')),
    'hex'
  );
  return new;
end;
$$;

-- Assignments: version, training and tenant must agree; only a published training
-- with an approved translation in the worker's language can be assigned; the
-- result columns are written by the service role only.
create or replace function private.welcome_desk_training_assignment_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session boolean := current_user in ('anon', 'authenticated');
begin
  if tg_op = 'INSERT' then
    if not exists (
      select 1
      from public.welcome_desk_training_versions v
      join public.welcome_desk_trainings t on t.id = v.training_id
      where v.id = new.version_id
        and v.training_id = new.training_id
        and t.organization_id = new.organization_id
        and t.status = 'published'
    ) then
      raise exception 'training version is not published in this organization' using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.welcome_desk_training_translations tr
      where tr.version_id = new.version_id and tr.language = new.language and tr.status = 'approved'
    ) then
      raise exception 'no approved translation for the worker language' using errcode = '42501';
    end if;
    if v_session then
      new.assigned_by := (select auth.uid());
      new.status := 'open';
      new.attempts := 0;
      new.score_percent := null;
      new.completed_at := null;
    end if;
  else
    if new.organization_id <> old.organization_id or new.training_id <> old.training_id
       or new.version_id <> old.version_id or new.case_id <> old.case_id or new.owner_id <> old.owner_id
       or new.language <> old.language then
      raise exception 'assignment identity is immutable' using errcode = '42501';
    end if;
    if v_session and (new.status <> old.status or new.attempts <> old.attempts
       or new.score_percent is distinct from old.score_percent
       or new.completed_at is distinct from old.completed_at) then
      raise exception 'assignment results are recorded by the server only' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.welcome_desk_training_touch() from public, anon, authenticated;
revoke all on function private.welcome_desk_training_guard() from public, anon, authenticated;
revoke all on function private.welcome_desk_training_version_guard() from public, anon, authenticated;
revoke all on function private.welcome_desk_training_translation_guard() from public, anon, authenticated;
revoke all on function private.welcome_desk_training_assignment_guard() from public, anon, authenticated;

drop trigger if exists welcome_desk_trainings_guard on public.welcome_desk_trainings;
create trigger welcome_desk_trainings_guard
  before insert or update on public.welcome_desk_trainings
  for each row execute function private.welcome_desk_training_guard();
drop trigger if exists welcome_desk_trainings_touch on public.welcome_desk_trainings;
create trigger welcome_desk_trainings_touch
  before update on public.welcome_desk_trainings
  for each row execute function private.welcome_desk_training_touch();

drop trigger if exists welcome_desk_training_versions_guard on public.welcome_desk_training_versions;
create trigger welcome_desk_training_versions_guard
  before insert or update on public.welcome_desk_training_versions
  for each row execute function private.welcome_desk_training_version_guard();
drop trigger if exists welcome_desk_training_versions_touch on public.welcome_desk_training_versions;
create trigger welcome_desk_training_versions_touch
  before update on public.welcome_desk_training_versions
  for each row execute function private.welcome_desk_training_touch();

drop trigger if exists welcome_desk_training_translations_guard on public.welcome_desk_training_translations;
create trigger welcome_desk_training_translations_guard
  before insert or update on public.welcome_desk_training_translations
  for each row execute function private.welcome_desk_training_translation_guard();
drop trigger if exists welcome_desk_training_translations_touch on public.welcome_desk_training_translations;
create trigger welcome_desk_training_translations_touch
  before update on public.welcome_desk_training_translations
  for each row execute function private.welcome_desk_training_touch();

drop trigger if exists welcome_desk_training_assignments_guard on public.welcome_desk_training_assignments;
create trigger welcome_desk_training_assignments_guard
  before insert or update on public.welcome_desk_training_assignments
  for each row execute function private.welcome_desk_training_assignment_guard();
drop trigger if exists welcome_desk_training_assignments_touch on public.welcome_desk_training_assignments;
create trigger welcome_desk_training_assignments_touch
  before update on public.welcome_desk_training_assignments
  for each row execute function private.welcome_desk_training_touch();

-- ---------------------------------------------------------------------------
-- grants
-- ---------------------------------------------------------------------------
alter table public.welcome_desk_trainings enable row level security;
alter table public.welcome_desk_training_versions enable row level security;
alter table public.welcome_desk_training_translations enable row level security;
alter table public.welcome_desk_training_assignments enable row level security;
alter table public.welcome_desk_training_attempts enable row level security;

revoke all on table public.welcome_desk_trainings from anon, authenticated;
revoke all on table public.welcome_desk_training_versions from anon, authenticated;
revoke all on table public.welcome_desk_training_translations from anon, authenticated;
revoke all on table public.welcome_desk_training_assignments from anon, authenticated;
revoke all on table public.welcome_desk_training_attempts from anon, authenticated;

grant all on table public.welcome_desk_trainings to service_role;
grant all on table public.welcome_desk_training_versions to service_role;
grant all on table public.welcome_desk_training_translations to service_role;
grant all on table public.welcome_desk_training_assignments to service_role;
grant all on table public.welcome_desk_training_attempts to service_role;

grant select, delete on table public.welcome_desk_trainings to authenticated;
grant insert (id, organization_id, title, topic, legal_basis, recurrence_months, pass_percent, current_version, status)
  on table public.welcome_desk_trainings to authenticated;
grant update (title, topic, legal_basis, recurrence_months, pass_percent, current_version, status)
  on table public.welcome_desk_trainings to authenticated;

grant select on table public.welcome_desk_training_versions to authenticated;
grant insert (id, training_id, organization_id, version, source_language, detected_language, source_title, source_body, quiz)
  on table public.welcome_desk_training_versions to authenticated;
grant update (source_language, detected_language, source_title, source_body, quiz)
  on table public.welcome_desk_training_versions to authenticated;

grant select on table public.welcome_desk_training_translations to authenticated;
grant insert (id, version_id, training_id, organization_id, language, title, body, quiz, origin, status)
  on table public.welcome_desk_training_translations to authenticated;
grant update (title, body, quiz, origin, status)
  on table public.welcome_desk_training_translations to authenticated;

grant select on table public.welcome_desk_training_assignments to authenticated;
grant insert (id, organization_id, training_id, version_id, case_id, owner_id, language, due_date)
  on table public.welcome_desk_training_assignments to authenticated;
grant update (due_date) on table public.welcome_desk_training_assignments to authenticated;
grant delete on table public.welcome_desk_training_assignments to authenticated;

-- Evidence is read-only for every session role. Only the server writes it.
grant select on table public.welcome_desk_training_attempts to authenticated;

-- ---------------------------------------------------------------------------
-- policies
-- ---------------------------------------------------------------------------
drop policy if exists welcome_desk_trainings_staff_select on public.welcome_desk_trainings;
create policy welcome_desk_trainings_staff_select on public.welcome_desk_trainings
  for select to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_trainings_staff_insert on public.welcome_desk_trainings;
create policy welcome_desk_trainings_staff_insert on public.welcome_desk_trainings
  for insert to authenticated
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_trainings_staff_update on public.welcome_desk_trainings;
create policy welcome_desk_trainings_staff_update on public.welcome_desk_trainings
  for update to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']))
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_trainings_admin_delete on public.welcome_desk_trainings;
create policy welcome_desk_trainings_admin_delete on public.welcome_desk_trainings
  for delete to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin']));

drop policy if exists welcome_desk_training_versions_staff_select on public.welcome_desk_training_versions;
create policy welcome_desk_training_versions_staff_select on public.welcome_desk_training_versions
  for select to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_training_versions_staff_insert on public.welcome_desk_training_versions;
create policy welcome_desk_training_versions_staff_insert on public.welcome_desk_training_versions
  for insert to authenticated
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_training_versions_staff_update on public.welcome_desk_training_versions;
create policy welcome_desk_training_versions_staff_update on public.welcome_desk_training_versions
  for update to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']))
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));

drop policy if exists welcome_desk_training_translations_staff_select on public.welcome_desk_training_translations;
create policy welcome_desk_training_translations_staff_select on public.welcome_desk_training_translations
  for select to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_training_translations_staff_insert on public.welcome_desk_training_translations;
create policy welcome_desk_training_translations_staff_insert on public.welcome_desk_training_translations
  for insert to authenticated
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_training_translations_staff_update on public.welcome_desk_training_translations;
create policy welcome_desk_training_translations_staff_update on public.welcome_desk_training_translations
  for update to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']))
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));

drop policy if exists welcome_desk_training_assignments_staff_select on public.welcome_desk_training_assignments;
create policy welcome_desk_training_assignments_staff_select on public.welcome_desk_training_assignments
  for select to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
drop policy if exists welcome_desk_training_assignments_staff_insert on public.welcome_desk_training_assignments;
create policy welcome_desk_training_assignments_staff_insert on public.welcome_desk_training_assignments
  for insert to authenticated
  with check (
    private.has_org_role(organization_id, array['owner', 'admin', 'member'])
    and exists (
      select 1
      from public.cases c
      where c.id = welcome_desk_training_assignments.case_id
        and c.owner_id = welcome_desk_training_assignments.owner_id
        and c.organization_id = welcome_desk_training_assignments.organization_id
        and c.horizon_module = 'unterlagen_erklaeren'
        and c.title like 'Welcome Desk ·%'
    )
  );
drop policy if exists welcome_desk_training_assignments_staff_update on public.welcome_desk_training_assignments;
create policy welcome_desk_training_assignments_staff_update on public.welcome_desk_training_assignments
  for update to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']))
  with check (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
-- Only an untouched assignment can be withdrawn; evidence is never deleted by staff.
drop policy if exists welcome_desk_training_assignments_admin_delete on public.welcome_desk_training_assignments;
create policy welcome_desk_training_assignments_admin_delete on public.welcome_desk_training_assignments
  for delete to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin']) and attempts = 0);

drop policy if exists welcome_desk_training_attempts_staff_select on public.welcome_desk_training_attempts;
create policy welcome_desk_training_attempts_staff_select on public.welcome_desk_training_attempts
  for select to authenticated
  using (private.has_org_role(organization_id, array['owner', 'admin', 'member']));
