-- HORIZON pending document uploads: owner-only read, server-only write.
--
-- Run only against a disposable local/staging database after applying all
-- migrations up to and including
--   supabase/migrations/20261112110000_horizon_pending_document_uploads.sql
-- The transaction always rolls back its synthetic fixtures. Any failed
-- assertion raises `RLS_TEST_FAILED: ...`.

begin;

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims',
           json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.check(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'RLS_TEST_FAILED: %', p_message; end if;
end;
$$;
grant execute on function pg_temp.login(uuid) to authenticated;
grant execute on function pg_temp.check(boolean, text) to authenticated;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-4000-8000-0000000000d1', 'pending-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}', '{}'),
  ('00000000-0000-4000-8000-0000000000d2', 'pending-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{}', '{}');

insert into public.cases (id, owner_id, title, intent)
values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000d1', 'Pending test', 'explanation');

-- service_role (as postgres here) writes a valid row.
insert into public.pending_document_uploads (id, owner_id, case_id, path, declared_mime, declared_size_bytes, expires_at)
values ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1',
        '00000000-0000-4000-8000-0000000000c1',
        '00000000-0000-4000-8000-0000000000d1/00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000e1-a.pdf',
        'application/pdf', 100, now() + interval '2 hours');

-- Path shape is enforced: a path in another owner's folder is refused.
do $$
begin
  begin
    insert into public.pending_document_uploads (id, owner_id, case_id, path, declared_mime, declared_size_bytes, expires_at)
    values ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000d1',
            '00000000-0000-4000-8000-0000000000c1',
            '00000000-0000-4000-8000-0000000000d2/00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000e2-a.pdf',
            'application/pdf', 100, now() + interval '2 hours');
    raise exception 'RLS_TEST_FAILED: foreign-owner path accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.pending_document_uploads (id, owner_id, case_id, path, declared_mime, declared_size_bytes, expires_at)
    values ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000d1',
            '00000000-0000-4000-8000-0000000000c1',
            '00000000-0000-4000-8000-0000000000d1/00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000e1-a.pdf',
            'application/pdf', 100, now() + interval '2 hours');
    raise exception 'RLS_TEST_FAILED: document id / path mismatch accepted';
  exception when check_violation or unique_violation then null;
  end;
end $$;

set local role authenticated;
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select pg_temp.check((select count(*) from public.pending_document_uploads) = 1, 'owner sees own pending upload');

do $$
begin
  begin
    insert into public.pending_document_uploads (id, owner_id, case_id, path, declared_mime, declared_size_bytes, expires_at)
    values ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000d1',
            '00000000-0000-4000-8000-0000000000c1',
            '00000000-0000-4000-8000-0000000000d1/00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000e4-a.pdf',
            'application/pdf', 100, now() + interval '2 hours');
    raise exception 'RLS_TEST_FAILED: authenticated could insert';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.pending_document_uploads set status = 'finalized';
    raise exception 'RLS_TEST_FAILED: authenticated could update';
  exception when insufficient_privilege then null;
  end;
end $$;

select pg_temp.login('00000000-0000-4000-8000-0000000000d2');
select pg_temp.check((select count(*) from public.pending_document_uploads) = 0, 'other user sees nothing');

reset role;
set local role anon;
do $$
begin
  perform 1 from public.pending_document_uploads;
  raise exception 'RLS_TEST_FAILED: anon could read';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Rows die with their case.
delete from public.cases where id = '00000000-0000-4000-8000-0000000000c1';
select pg_temp.check((select count(*) from public.pending_document_uploads) = 0, 'cascade with case');

\echo horizon_pending_document_uploads_isolation: all assertions passed
rollback;
