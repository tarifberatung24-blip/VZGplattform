-- Vollmacht Center: additive schema only. This migration is prepared for controlled rollout;
-- it is not applied by the implementation task.

create table if not exists public.vollmacht_templates (
  id uuid primary key default gen_random_uuid(),
  template_key text not null,
  provider_category text not null check (provider_category in ('energy','authorities','telecom','insurance','banking','other')),
  provider_key text,
  language text not null check (language in ('de','bg')),
  version integer not null check (version > 0),
  legal_text text not null,
  authority_scope text[] not null default '{}',
  review_status text not null default 'draft' check (review_status in ('draft','approved','retired')),
  approved_by text,
  approved_at timestamptz,
  expires_at timestamptz,
  replaces_template_id uuid references public.vollmacht_templates(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (template_key, version),
  check (review_status <> 'approved' or (approved_at is not null and approved_by is not null)),
  check (authority_scope <@ array['provider_information','existing_contract_information','defined_existing_contract_change']::text[])
);

create index if not exists vollmacht_templates_available_idx
  on public.vollmacht_templates(provider_category, provider_key, language, review_status, version desc);

insert into public.vollmacht_templates (
  template_key, provider_category, language, version, legal_text, authority_scope, review_status
) values (
  'vollmacht.general.de', 'other', 'de', 1,
  'ENTWURF – KEINE JURISTISCH GEPRÜFTE ODER WIRKSAME VOLLMACHT. Der feste Rechtstext muss vor einer Freigabe durch eine qualifizierte Stelle erstellt und geprüft werden.',
  array['provider_information'], 'draft'
) on conflict (template_key, version) do nothing;

create table if not exists public.vollmacht_documents (
  id uuid primary key default gen_random_uuid(),
  document_reference text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid not null,
  provider_id uuid references public.providers(id) on delete set null,
  template_id uuid not null references public.vollmacht_templates(id) on delete restrict,
  template_version integer not null check (template_version > 0),
  provider_category text not null check (provider_category in ('energy','authorities','telecom','insurance','banking','other')),
  provider_name text not null check (char_length(provider_name) between 1 and 240),
  provider_contact_email text,
  provider_contact_source text,
  provider_contact_verified_at timestamptz,
  representative_snapshot jsonb not null,
  customer_data jsonb not null,
  authority_scope text[] not null,
  status text not null default 'draft' check (status in ('draft','signed','revoked')),
  send_status text not null default 'not_sent' check (send_status in ('not_sent','sending','sent','failed','blocked','provider_unavailable')),
  send_recipient text,
  send_subject text,
  send_provider_message_id text,
  send_outcome_at timestamptz,
  signed_at timestamptz,
  signature_name text,
  signature_event_id uuid,
  consent_text text,
  consent_text_version text,
  draft_sha256 text check (draft_sha256 is null or draft_sha256 ~ '^[a-f0-9]{64}$'),
  document_sha256 text check (document_sha256 is null or document_sha256 ~ '^[a-f0-9]{64}$'),
  storage_path text,
  signing_ip inet,
  signing_user_agent text,
  email_verified boolean,
  gps_latitude double precision check (gps_latitude is null or gps_latitude between -90 and 90),
  gps_longitude double precision check (gps_longitude is null or gps_longitude between -180 and 180),
  gps_accuracy_m double precision check (gps_accuracy_m is null or gps_accuracy_m between 0 and 100000),
  gps_consent boolean not null default false,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vollmacht_documents_case_owner_fk foreign key (case_id, user_id)
    references public.cases(id, owner_id) on delete cascade,
  check (storage_path is null or storage_path in (
    user_id::text || '/' || case_id::text || '/vollmacht/' || id::text || '/draft.pdf',
    user_id::text || '/' || case_id::text || '/vollmacht/' || id::text || '/signed.pdf'
  )),
  check (status <> 'signed' or (signed_at is not null and signature_name is not null and signature_event_id is not null and document_sha256 is not null and storage_path is not null and consent_text_version is not null)),
  check (gps_consent or (gps_latitude is null and gps_longitude is null and gps_accuracy_m is null)),
  check (status <> 'revoked' or revoked_at is not null)
);

create index if not exists vollmacht_documents_owner_created_idx
  on public.vollmacht_documents(user_id, created_at desc);
create index if not exists vollmacht_documents_case_owner_idx
  on public.vollmacht_documents(case_id, user_id);
create index if not exists vollmacht_documents_provider_idx
  on public.vollmacht_documents(provider_id) where provider_id is not null;

create table if not exists public.vollmacht_events (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.vollmacht_documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('created','signed','sent','send_failed','send_blocked','revoked')),
  occurred_at timestamptz not null default now(),
  event_data jsonb not null default '{}'::jsonb
);

create index if not exists vollmacht_events_owner_created_idx
  on public.vollmacht_events(user_id, occurred_at desc);

create table if not exists public.vollmacht_provider_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_name text not null,
  contact_type text not null check (contact_type in ('customer_service_email','postal_address','submission_requirements','impressum','contact_page','official_website')),
  contact_value text not null,
  source_url text not null,
  verified_at timestamptz not null,
  confidence text not null check (confidence in ('unverified','user_confirmed')),
  created_at timestamptz not null default now(),
  check (source_url ~ '^https://')
);

create table if not exists public.vollmacht_campaign_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,
  reference_id uuid references public.vollmacht_documents(id) on delete cascade,
  session_id uuid,
  event_type text not null check (event_type in ('landing_visit','registration_conversion','started','signed','email_connected','sent')),
  locale text not null check (locale in ('bg','de')),
  utm_source text check (utm_source is null or utm_source ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  utm_medium text check (utm_medium is null or utm_medium ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  utm_campaign text check (utm_campaign is null or utm_campaign ~ '^[A-Za-z0-9_.:-]{1,160}$'),
  utm_content text check (utm_content is null or utm_content ~ '^[A-Za-z0-9_.:-]{1,160}$'),
  referral_group text check (referral_group is null or referral_group ~ '^[A-Za-z0-9_.:-]{1,160}$'),
  created_at timestamptz not null default now()
);

create index if not exists vollmacht_campaign_events_created_idx on public.vollmacht_campaign_events(created_at desc);
create index if not exists vollmacht_campaign_events_user_idx on public.vollmacht_campaign_events(user_id, created_at desc);
create unique index if not exists vollmacht_campaign_events_reference_unique on public.vollmacht_campaign_events(reference_id, event_type) where reference_id is not null;
create unique index if not exists vollmacht_campaign_events_registration_unique on public.vollmacht_campaign_events(user_id, event_type) where event_type = 'registration_conversion';
create unique index if not exists vollmacht_campaign_events_landing_unique on public.vollmacht_campaign_events(session_id, event_type) where event_type = 'landing_visit';

alter table public.vollmacht_templates enable row level security;
alter table public.vollmacht_documents enable row level security;
alter table public.vollmacht_events enable row level security;
alter table public.vollmacht_provider_contacts enable row level security;
alter table public.vollmacht_campaign_events enable row level security;

revoke all on public.vollmacht_templates from anon, authenticated;
revoke all on public.vollmacht_documents from anon, authenticated;
revoke all on public.vollmacht_events from anon, authenticated;
revoke all on public.vollmacht_provider_contacts from anon, authenticated;
revoke all on public.vollmacht_campaign_events from anon, authenticated;
grant select on public.vollmacht_templates to authenticated;
grant select on public.vollmacht_documents to authenticated;
grant select on public.vollmacht_events to authenticated;
grant select, insert, update, delete on public.vollmacht_provider_contacts to authenticated;
grant select on public.vollmacht_campaign_events to authenticated;
grant select, insert on public.vollmacht_campaign_events to anon;
grant all on public.vollmacht_templates, public.vollmacht_documents, public.vollmacht_events,
  public.vollmacht_provider_contacts, public.vollmacht_campaign_events to service_role;
grant usage, select on sequence public.vollmacht_campaign_events_id_seq to anon, authenticated, service_role;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'vollmacht_templates' and policyname = 'vollmacht_templates_read') then
    execute $policy$create policy vollmacht_templates_read on public.vollmacht_templates for select to authenticated using (true)$policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'vollmacht_documents' and policyname = 'vollmacht_documents_owner_select') then
    execute $policy$create policy vollmacht_documents_owner_select on public.vollmacht_documents for select to authenticated using ((select auth.uid()) = user_id and exists (select 1 from public.cases c where c.id = vollmacht_documents.case_id and c.owner_id = (select auth.uid())) )$policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'vollmacht_events' and policyname = 'vollmacht_events_owner_select') then
    execute $policy$create policy vollmacht_events_owner_select on public.vollmacht_events for select to authenticated using ((select auth.uid()) = user_id)$policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'vollmacht_provider_contacts' and policyname = 'vollmacht_contacts_owner_all') then
    execute $policy$create policy vollmacht_contacts_owner_all on public.vollmacht_provider_contacts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)$policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'vollmacht_campaign_events' and policyname = 'vollmacht_campaign_owner_read') then
    execute $policy$create policy vollmacht_campaign_owner_read on public.vollmacht_campaign_events for select to authenticated using ((select auth.uid()) = user_id)$policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'vollmacht_campaign_events' and policyname = 'vollmacht_campaign_anon_landing') then
    execute $policy$create policy vollmacht_campaign_anon_landing on public.vollmacht_campaign_events for insert to anon with check (user_id is null and event_type = 'landing_visit')$policy$;
  end if;
end;
$$;

create or replace function public.protect_vollmacht_document()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if current_user <> 'service_role' or new.status <> 'draft' or new.signed_at is not null or new.document_sha256 is not null or new.signature_event_id is not null then
      raise exception 'vollmacht_documents_must_start_as_server_created_draft';
    end if;
    return new;
  end if;

  if current_user <> 'service_role' then raise exception 'vollmacht_document_mutation_requires_server_authorization'; end if;
  if old.user_id <> new.user_id or old.case_id <> new.case_id or old.provider_id is distinct from new.provider_id
     or old.template_id <> new.template_id or old.template_version <> new.template_version
     or old.draft_sha256 is distinct from new.draft_sha256 then
    raise exception 'vollmacht_document_identity_is_immutable';
  end if;

  if new.status <> old.status and not ((old.status = 'draft' and new.status = 'signed') or (old.status = 'signed' and new.status = 'revoked')) then
    raise exception 'vollmacht_status_change_invalid';
  end if;

  if old.status <> 'draft' and (
    old.document_reference is distinct from new.document_reference or
    old.provider_category is distinct from new.provider_category or
    old.provider_name is distinct from new.provider_name or
    old.provider_contact_email is distinct from new.provider_contact_email or
    old.provider_contact_source is distinct from new.provider_contact_source or
    old.provider_contact_verified_at is distinct from new.provider_contact_verified_at or
    old.representative_snapshot is distinct from new.representative_snapshot or
    old.customer_data is distinct from new.customer_data or
    old.authority_scope is distinct from new.authority_scope or
    old.draft_sha256 is distinct from new.draft_sha256 or
    old.signed_at is distinct from new.signed_at or
    old.signature_name is distinct from new.signature_name or
    old.signature_event_id is distinct from new.signature_event_id or
    old.consent_text is distinct from new.consent_text or
    old.consent_text_version is distinct from new.consent_text_version or
    old.document_sha256 is distinct from new.document_sha256 or
    old.storage_path is distinct from new.storage_path or
    old.email_verified is distinct from new.email_verified
  ) then
    raise exception 'signed_vollmacht_evidence_is_immutable';
  end if;

  if new.updated_at < old.updated_at then new.updated_at := old.updated_at; end if;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
     where tgrelid = 'public.vollmacht_documents'::regclass
       and tgname = 'protect_vollmacht_document_before_write'
       and not tgisinternal
  ) then
    execute $trigger$create trigger protect_vollmacht_document_before_write before insert or update on public.vollmacht_documents for each row execute function public.protect_vollmacht_document()$trigger$;
  end if;
end;
$$;

create or replace function public.protect_vollmacht_template()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.legal_text is distinct from new.legal_text or old.template_key is distinct from new.template_key
     or old.version is distinct from new.version or old.provider_category is distinct from new.provider_category
     or old.provider_key is distinct from new.provider_key or old.language is distinct from new.language
     or old.authority_scope is distinct from new.authority_scope then
    raise exception 'template_content_is_versioned_and_immutable';
  end if;
  if new.review_status = 'approved' and old.review_status <> 'approved' and current_user <> 'service_role' then
    raise exception 'template_approval_requires_server_authorization';
  end if;
  return new;
end;
$$;
do $$
begin
  if not exists (
    select 1 from pg_trigger
     where tgrelid = 'public.vollmacht_templates'::regclass
       and tgname = 'protect_vollmacht_template_before_update'
       and not tgisinternal
  ) then
    execute $trigger$create trigger protect_vollmacht_template_before_update before update on public.vollmacht_templates for each row execute function public.protect_vollmacht_template()$trigger$;
  end if;
end;
$$;

create or replace function public.approve_vollmacht_template(p_template_id uuid, p_reviewer text, p_expires_at timestamptz default null)
returns void language plpgsql set search_path = '' as $$
begin
  if current_user <> 'service_role' then raise exception 'template_approval_requires_service_role'; end if;
  if p_reviewer is null or length(trim(p_reviewer)) < 3 then raise exception 'reviewer_required'; end if;
  update public.vollmacht_templates
     set review_status = 'approved', approved_by = trim(p_reviewer), approved_at = now(), expires_at = p_expires_at
   where id = p_template_id and review_status = 'draft';
  if not found then raise exception 'template_not_found_or_not_draft'; end if;
end;
$$;
revoke all on function public.approve_vollmacht_template(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.approve_vollmacht_template(uuid, text, timestamptz) to service_role;

create or replace function public.complete_vollmacht_signature(
  p_document_id uuid, p_user_id uuid, p_signed_at timestamptz, p_signature_name text,
  p_event_id uuid, p_consent_text text, p_consent_version text, p_draft_sha256 text,
  p_document_sha256 text, p_storage_path text, p_signing_ip inet, p_user_agent text,
  p_email_verified boolean, p_gps_latitude double precision, p_gps_longitude double precision,
  p_gps_accuracy_m double precision, p_gps_consent boolean
) returns void language plpgsql set search_path = '' as $$
begin
  if current_user <> 'service_role' then raise exception 'signature_requires_server_authorization'; end if;
  if p_signature_name is null or length(trim(p_signature_name)) < 3
     or p_consent_text is null or length(trim(p_consent_text)) < 10
     or p_consent_version is null or length(trim(p_consent_version)) < 1 then
    raise exception 'signature_consent_invalid';
  end if;
  if p_document_sha256 !~ '^[a-f0-9]{64}$' or p_draft_sha256 !~ '^[a-f0-9]{64}$' then raise exception 'document_hash_invalid'; end if;
  if p_gps_consent is distinct from (p_gps_latitude is not null and p_gps_longitude is not null and p_gps_accuracy_m is not null) then raise exception 'location_consent_invalid'; end if;

  update public.vollmacht_documents d
     set status = 'signed', signed_at = p_signed_at, signature_name = trim(p_signature_name),
         signature_event_id = p_event_id, consent_text = p_consent_text,
         consent_text_version = p_consent_version, document_sha256 = p_document_sha256,
         storage_path = p_storage_path, signing_ip = p_signing_ip,
         signing_user_agent = left(p_user_agent, 500), email_verified = p_email_verified,
         gps_latitude = p_gps_latitude, gps_longitude = p_gps_longitude,
         gps_accuracy_m = p_gps_accuracy_m, gps_consent = p_gps_consent, updated_at = now()
   where d.id = p_document_id and d.user_id = p_user_id and d.status = 'draft'
     and d.draft_sha256 = p_draft_sha256
     and d.storage_path = d.user_id::text || '/' || d.case_id::text || '/vollmacht/' || d.id::text || '/draft.pdf'
     and p_storage_path = d.user_id::text || '/' || d.case_id::text || '/vollmacht/' || d.id::text || '/signed.pdf'
     and exists (
       select 1 from public.vollmacht_templates t
        where t.id = d.template_id and t.review_status = 'approved'
          and t.approved_at is not null and (t.expires_at is null or t.expires_at > now())
     );
  if not found then raise exception 'draft_changed_or_template_unavailable'; end if;

  insert into public.vollmacht_events(id, document_id, user_id, event_type, event_data)
  values (p_event_id, p_document_id, p_user_id, 'signed', jsonb_build_object(
    'templateVersion', (select d.template_version from public.vollmacht_documents d where d.id = p_document_id),
    'sha256', p_document_sha256, 'consentVersion', p_consent_version,
    'emailVerified', p_email_verified, 'locationCaptured', p_gps_consent
  ));
end;
$$;
revoke all on function public.complete_vollmacht_signature(uuid, uuid, timestamptz, text, uuid, text, text, text, text, text, inet, text, boolean, double precision, double precision, double precision, boolean) from public, anon, authenticated;
grant execute on function public.complete_vollmacht_signature(uuid, uuid, timestamptz, text, uuid, text, text, text, text, text, inet, text, boolean, double precision, double precision, double precision, boolean) to service_role;

create or replace function public.complete_vollmacht_send(
  p_document_id uuid, p_user_id uuid, p_send_status text, p_recipient text,
  p_subject text, p_provider_message_id text, p_event_id uuid, p_event_data jsonb
) returns void language plpgsql set search_path = '' as $$
declare event_name text;
begin
  if current_user <> 'service_role' then raise exception 'send_record_requires_server_authorization'; end if;
  if p_send_status not in ('sent','failed','blocked','provider_unavailable') then raise exception 'send_status_invalid'; end if;
  update public.vollmacht_documents
     set send_status = p_send_status, send_recipient = p_recipient, send_subject = p_subject,
         send_provider_message_id = p_provider_message_id, send_outcome_at = now(), updated_at = now()
   where id = p_document_id and user_id = p_user_id and status = 'signed' and send_status = 'sending';
  if not found then raise exception 'send_attempt_not_current'; end if;
  event_name := case when p_send_status = 'sent' then 'sent' when p_send_status = 'blocked' then 'send_blocked' else 'send_failed' end;
  insert into public.vollmacht_events(id, document_id, user_id, event_type, event_data)
  values (p_event_id, p_document_id, p_user_id, event_name, coalesce(p_event_data, '{}'::jsonb));
end;
$$;
revoke all on function public.complete_vollmacht_send(uuid, uuid, text, text, text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.complete_vollmacht_send(uuid, uuid, text, text, text, text, uuid, jsonb) to service_role;

create or replace function public.revoke_vollmacht_document(p_document_id uuid, p_user_id uuid, p_event_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if current_user <> 'service_role' then raise exception 'revocation_requires_server_authorization'; end if;
  update public.vollmacht_documents set status = 'revoked', revoked_at = now(), updated_at = now()
   where id = p_document_id and user_id = p_user_id and status = 'signed';
  if not found then raise exception 'document_not_revokeable'; end if;
  insert into public.vollmacht_events(id, document_id, user_id, event_type, event_data)
  values (p_event_id, p_document_id, p_user_id, 'revoked', jsonb_build_object('notificationSent', false));
end;
$$;
revoke all on function public.revoke_vollmacht_document(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_vollmacht_document(uuid, uuid, uuid) to service_role;

create or replace function public.purge_vollmacht_request_evidence()
returns bigint language plpgsql set search_path = '' as $$
declare
  affected bigint;
  campaign_affected bigint;
begin
  if current_user <> 'service_role' then raise exception 'retention_job_requires_service_role'; end if;
  update public.vollmacht_documents
     set signing_ip = null, signing_user_agent = null,
         gps_latitude = null, gps_longitude = null, gps_accuracy_m = null, gps_consent = false
   where signed_at < now() - interval '90 days'
     and (signing_ip is not null or signing_user_agent is not null or gps_latitude is not null);
  get diagnostics affected = row_count;
  delete from public.vollmacht_campaign_events where created_at < now() - interval '90 days';
  get diagnostics campaign_affected = row_count;
  return affected + campaign_affected;
end;
$$;
revoke all on function public.purge_vollmacht_request_evidence() from public, anon, authenticated;
grant execute on function public.purge_vollmacht_request_evidence() to service_role;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'vollmacht_generated_documents_owner_insert') then
    execute $policy$create policy vollmacht_generated_documents_owner_insert on storage.objects for insert to authenticated with check (
      bucket_id = 'generated-documents'
      and array_length(storage.foldername(name), 1) = 4
      and array_length(string_to_array(name, '/'), 1) = 5
      and (storage.foldername(name))[1] = (select auth.uid()::text)
      and (storage.foldername(name))[3] = 'vollmacht'
      and split_part(name, '/', 5) in ('draft.pdf','signed.pdf')
      and exists (select 1 from public.cases c where c.id::text = (storage.foldername(name))[2] and c.owner_id = (select auth.uid()))
      and exists (select 1 from public.vollmacht_documents d where d.id::text = (storage.foldername(name))[4] and d.case_id::text = (storage.foldername(name))[2] and d.user_id = (select auth.uid()) and ((split_part(name, '/', 5) = 'draft.pdf' and d.storage_path = name) or (split_part(name, '/', 5) = 'signed.pdf' and d.status = 'draft')))
    )$policy$;
  end if;
end;
$$;

comment on table public.vollmacht_documents is 'Private, owner-scoped mandate drafts and signatures. User signature evidence (IP, user agent, optional GPS) is purged after 90 days by the service-role retention function. Per-document deletion removes the generated-document object through the server endpoint; account deletion must also clean the user storage prefix.';
comment on table public.vollmacht_templates is 'Versioned legal text registry. Drafts are not signable; approved wording is immutable to customers and only new versions may replace it.';
comment on table public.vollmacht_campaign_events is 'Campaign-attribution funnel events contain no IP, user agent, email, or document content and are deleted after 90 days by the existing daily notifications maintenance route.';
