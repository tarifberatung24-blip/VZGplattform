-- Vollmacht MVP: organization read access, mandate purpose, simple-signature
-- evidence and a ready-to-send mark. Prepared only. Not applied to production.
--
-- Apply after 20261114090000_vollmacht_center.sql. Organization policies are
-- created only when private.org_shared_visible already exists
-- (20261112090000_horizon_organizations_rls.sql). Without it, the customer
-- owner policy from the center migration remains the only read path.

alter table public.vollmacht_documents add column if not exists organization_id uuid;
alter table public.vollmacht_documents add column if not exists mandate_purpose text;
alter table public.vollmacht_documents add column if not exists signature_method text;
alter table public.vollmacht_documents add column if not exists signature_image_sha256 text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'vollmacht_documents_mandate_purpose_check') then
    alter table public.vollmacht_documents
      add constraint vollmacht_documents_mandate_purpose_check
      check (mandate_purpose is null or mandate_purpose in ('tarifwechsel', 'kuendigung', 'auskunft'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'vollmacht_documents_signature_method_check') then
    alter table public.vollmacht_documents
      add constraint vollmacht_documents_signature_method_check
      check (signature_method is null or signature_method in ('simple_electronic', 'wet_ink'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'vollmacht_documents_signature_image_sha_check') then
    alter table public.vollmacht_documents
      add constraint vollmacht_documents_signature_image_sha_check
      check (signature_image_sha256 is null or signature_image_sha256 ~ '^[a-f0-9]{64}$');
  end if;
end;
$$;

create index if not exists vollmacht_documents_organization_idx
  on public.vollmacht_documents(organization_id, created_at desc)
  where organization_id is not null;

-- Replace the status and send-status checks so expired and ready_to_send fit.
-- Named drops make a second apply a no-op. The loop removes the original
-- inline checks, whose catalog text does not use the word "in".
alter table public.vollmacht_documents drop constraint if exists vollmacht_documents_status_values;
alter table public.vollmacht_documents drop constraint if exists vollmacht_documents_send_status_values;
alter table public.vollmacht_events drop constraint if exists vollmacht_events_event_type_values;

do $$
declare
  constraint_row record;
  definition text;
begin
  for constraint_row in
    select oid, conname, conrelid
    from pg_constraint
    where contype = 'c'
      and conrelid in ('public.vollmacht_documents'::regclass, 'public.vollmacht_events'::regclass)
  loop
    definition := pg_get_constraintdef(constraint_row.oid);
    if definition ~* 'draft' and definition ~* 'signed' and definition ~* 'revoked' and definition !~* 'expired' then
      execute format('alter table %s drop constraint %I', constraint_row.conrelid::regclass, constraint_row.conname);
    elsif definition ~* 'not_sent' and definition ~* 'sending' and definition !~* 'ready_to_send' then
      execute format('alter table %s drop constraint %I', constraint_row.conrelid::regclass, constraint_row.conname);
    elsif definition ~* 'event_type' and definition ~* 'send_failed' and definition !~* 'ready_to_send' then
      execute format('alter table %s drop constraint %I', constraint_row.conrelid::regclass, constraint_row.conname);
    end if;
  end loop;
end;
$$;

alter table public.vollmacht_documents
  add constraint vollmacht_documents_status_values
  check (status in ('draft', 'signed', 'revoked', 'expired'));

alter table public.vollmacht_documents
  add constraint vollmacht_documents_send_status_values
  check (send_status in ('not_sent', 'ready_to_send', 'sending', 'sent', 'failed', 'blocked', 'provider_unavailable'));

alter table public.vollmacht_events
  add constraint vollmacht_events_event_type_values
  check (event_type in ('created', 'signed', 'ready_to_send', 'sent', 'send_failed', 'send_blocked', 'revoked'));

create or replace function public.protect_vollmacht_document()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if current_user <> 'service_role' or new.status <> 'draft' or new.signed_at is not null or new.document_sha256 is not null or new.signature_event_id is not null then
      raise exception 'vollmacht_documents_must_start_as_server_created_draft';
    end if;
    return new;
  end if;

  if current_user <> 'service_role' then
    raise exception 'vollmacht_document_mutation_requires_server_authorization';
  end if;
  if old.user_id <> new.user_id or old.case_id <> new.case_id or old.provider_id is distinct from new.provider_id
     or old.template_id <> new.template_id or old.template_version <> new.template_version
     or old.draft_sha256 is distinct from new.draft_sha256 then
    raise exception 'vollmacht_document_identity_is_immutable';
  end if;

  if new.status <> old.status and not (
    (old.status = 'draft' and new.status = 'signed')
    or (old.status = 'signed' and new.status = 'revoked')
    or (old.status = 'signed' and new.status = 'expired')
  ) then
    raise exception 'vollmacht_status_change_invalid';
  end if;

  if old.status <> 'draft' and (
    old.document_reference is distinct from new.document_reference or
    old.provider_category is distinct from new.provider_category or
    old.provider_name is distinct from new.provider_name or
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
    old.signature_method is distinct from new.signature_method or
    old.signature_image_sha256 is distinct from new.signature_image_sha256 or
    old.mandate_purpose is distinct from new.mandate_purpose
  ) then
    raise exception 'signed_vollmacht_evidence_is_immutable';
  end if;

  if new.updated_at < old.updated_at then
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;

-- Customer keeps the existing owner policy. Organization staff (not workers)
-- may read a document only while the case owner is still a member.
do $$
begin
  if to_regprocedure('private.org_shared_visible(uuid,uuid)') is not null
     and not exists (
       select 1 from pg_policies
       where schemaname = 'public' and tablename = 'vollmacht_documents' and policyname = 'vollmacht_documents_org_select'
     ) then
    execute $policy$create policy vollmacht_documents_org_select on public.vollmacht_documents
      for select to authenticated
      using (
        organization_id is not null
        and private.org_shared_visible(organization_id, user_id)
      )$policy$;
  end if;

  if to_regprocedure('private.org_shared_visible(uuid,uuid)') is not null
     and not exists (
       select 1 from pg_policies
       where schemaname = 'public' and tablename = 'vollmacht_events' and policyname = 'vollmacht_events_org_select'
     ) then
    execute $policy$create policy vollmacht_events_org_select on public.vollmacht_events
      for select to authenticated
      using (
        exists (
          select 1 from public.vollmacht_documents d
          where d.id = vollmacht_events.document_id
            and d.organization_id is not null
            and private.org_shared_visible(d.organization_id, d.user_id)
        )
      )$policy$;
  end if;
end;
$$;

create or replace function public.mark_vollmacht_ready_to_send(p_document_id uuid, p_owner_id uuid, p_event_id uuid, p_actor_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'service_role' then
    raise exception 'ready_to_send_requires_server_authorization';
  end if;
  update public.vollmacht_documents
     set send_status = 'ready_to_send', updated_at = now()
   where id = p_document_id
     and user_id = p_owner_id
     and status = 'signed'
     and send_status = 'not_sent'
     and char_length(btrim(provider_name)) > 0;
  if not found then
    raise exception 'document_not_ready';
  end if;
  insert into public.vollmacht_events (id, document_id, user_id, event_type, event_data)
  values (
    p_event_id,
    p_document_id,
    p_owner_id,
    'ready_to_send',
    jsonb_build_object('actorId', p_actor_id, 'sent', false)
  );
end;
$$;

revoke all on function public.mark_vollmacht_ready_to_send(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_vollmacht_ready_to_send(uuid, uuid, uuid, uuid) to service_role;

create or replace function public.revoke_vollmacht_as_actor(p_document_id uuid, p_owner_id uuid, p_actor_id uuid, p_event_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'service_role' then
    raise exception 'revocation_requires_server_authorization';
  end if;
  update public.vollmacht_documents
     set status = 'revoked', revoked_at = now(), updated_at = now()
   where id = p_document_id and user_id = p_owner_id and status = 'signed';
  if not found then
    raise exception 'document_not_revokeable';
  end if;
  insert into public.vollmacht_events (id, document_id, user_id, event_type, event_data)
  values (
    p_event_id,
    p_document_id,
    p_owner_id,
    'revoked',
    jsonb_build_object('actorId', p_actor_id, 'notificationSent', false)
  );
end;
$$;

revoke all on function public.revoke_vollmacht_as_actor(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_vollmacht_as_actor(uuid, uuid, uuid, uuid) to service_role;

create or replace function public.record_vollmacht_wet_ink(
  p_document_id uuid,
  p_owner_id uuid,
  p_signed_at timestamptz,
  p_signature_name text,
  p_event_id uuid,
  p_document_sha256 text,
  p_storage_path text,
  p_signing_ip inet,
  p_user_agent text
) returns void
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'service_role' then
    raise exception 'signature_requires_server_authorization';
  end if;
  if p_document_sha256 !~ '^[a-f0-9]{64}$' then
    raise exception 'document_hash_invalid';
  end if;
  update public.vollmacht_documents
     set status = 'signed',
         signed_at = p_signed_at,
         signature_name = trim(p_signature_name),
         signature_event_id = p_event_id,
         signature_method = 'wet_ink',
         document_sha256 = p_document_sha256,
         storage_path = p_storage_path,
         signing_ip = p_signing_ip,
         signing_user_agent = left(coalesce(p_user_agent, ''), 500),
         consent_text = 'Papierfassung hochgeladen. Keine qualifizierte elektronische Signatur.',
         consent_text_version = 'vollmacht-wet-ink-v1',
         updated_at = now()
   where id = p_document_id
     and user_id = p_owner_id
     and status = 'draft'
     and p_storage_path = user_id::text || '/' || case_id::text || '/vollmacht/' || id::text || '/signed.pdf';
  if not found then
    raise exception 'draft_not_uploadable';
  end if;
  insert into public.vollmacht_events (id, document_id, user_id, event_type, event_data)
  values (
    p_event_id,
    p_document_id,
    p_owner_id,
    'signed',
    jsonb_build_object('method', 'wet_ink', 'sha256', p_document_sha256)
  );
end;
$$;

revoke all on function public.record_vollmacht_wet_ink(uuid, uuid, timestamptz, text, uuid, text, text, inet, text) from public, anon, authenticated;
grant execute on function public.record_vollmacht_wet_ink(uuid, uuid, timestamptz, text, uuid, text, text, inet, text) to service_role;
