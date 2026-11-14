-- Run only on a disposable Supabase test database after the project migrations,
-- 20261114090000_vollmacht_center.sql and 20261114130000_vollmacht_scan_pages.sql.
-- This test is prepared, not executed here. All fixtures roll back. No production
-- migration or data is touched.
--
-- Proves: RLS owner isolation on vollmacht_scan_pages, that the storage insert
-- policy on the dedicated `vollmacht-scan-pages` bucket requires the matching row
-- and the caller's own prefix, that the FK to vollmacht_documents is enforced,
-- and that the two-step retention functions are service-role only.

begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('81000000-0000-4000-8000-000000000001', 'scan-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
  ('82000000-0000-4000-8000-000000000002', 'scan-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

-- The FK must reject an unknown document id.
do $$
begin
  begin
    insert into public.vollmacht_scan_pages (user_id, session_id, page_key, position, storage_path, content_type, byte_size, page_sha256, attached_document_id)
    values ('81000000-0000-4000-8000-000000000001', '83000000-0000-4000-8000-000000000003', '85000000-0000-4000-8000-000000000005', 1,
            '81000000-0000-4000-8000-000000000001/83000000-0000-4000-8000-000000000003/85000000-0000-4000-8000-000000000005.jpg', 'image/jpeg', 10, repeat('a', 64),
            '84000000-0000-4000-8000-000000000004');
    raise exception 'RLS_TEST_FAILED: scan page accepted an unknown document';
  exception when foreign_key_violation then
    null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into public.vollmacht_scan_pages (user_id, session_id, page_key, position, storage_path, content_type, byte_size, page_sha256)
values ('81000000-0000-4000-8000-000000000001', '83000000-0000-4000-8000-000000000003', '85000000-0000-4000-8000-000000000005', 1,
        '81000000-0000-4000-8000-000000000001/83000000-0000-4000-8000-000000000003/85000000-0000-4000-8000-000000000005.jpg', 'image/jpeg', 10, repeat('a', 64));

-- The object path matches the row, so the insert policy admits it.
insert into storage.objects (bucket_id, name)
values ('vollmacht-scan-pages', '81000000-0000-4000-8000-000000000001/83000000-0000-4000-8000-000000000003/85000000-0000-4000-8000-000000000005.jpg');

do $$
begin
  if (select count(*) from public.vollmacht_scan_pages) <> 1 then
    raise exception 'RLS_TEST_FAILED: owner must see exactly one own scan page';
  end if;
  if has_table_privilege(current_user, 'public.vollmacht_scan_pages', 'SELECT') is not true then
    raise exception 'RLS_TEST_FAILED: owner must be able to read own scan pages';
  end if;
  -- An object with no matching row must be refused.
  begin
    insert into storage.objects (bucket_id, name)
    values ('vollmacht-scan-pages', '81000000-0000-4000-8000-000000000001/83000000-0000-4000-8000-000000000003/86000000-0000-4000-8000-000000000006.jpg');
    raise exception 'RLS_TEST_FAILED: storage write must require a matching scan-page row';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '82000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"82000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.vollmacht_scan_pages) <> 0 then
    raise exception 'RLS_TEST_FAILED: customer B must not see customer A scan pages';
  end if;
  begin
    insert into public.vollmacht_scan_pages (user_id, session_id, page_key, position, storage_path, content_type, byte_size, page_sha256)
    values ('81000000-0000-4000-8000-000000000001', '83000000-0000-4000-8000-000000000003', '87000000-0000-4000-8000-000000000007', 2,
            '81000000-0000-4000-8000-000000000001/83000000-0000-4000-8000-000000000003/87000000-0000-4000-8000-000000000007.jpg', 'image/jpeg', 10, repeat('b', 64));
    raise exception 'RLS_TEST_FAILED: customer B must not insert into customer A scope';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into storage.objects (bucket_id, name)
    values ('vollmacht-scan-pages', '81000000-0000-4000-8000-000000000001/83000000-0000-4000-8000-000000000003/85000000-0000-4000-8000-000000000005.jpg');
    raise exception 'RLS_TEST_FAILED: customer B must not write customer A Storage path';
  exception when insufficient_privilege then
    null;
  end;
  if has_function_privilege(current_user, 'public.list_expired_vollmacht_scan_pages(integer)', 'EXECUTE') then
    raise exception 'RLS_TEST_FAILED: customers must not execute the retention listing';
  end if;
  if has_function_privilege(current_user, 'public.delete_vollmacht_scan_pages(text[])', 'EXECUTE') then
    raise exception 'RLS_TEST_FAILED: customers must not execute the retention delete';
  end if;
end;
$$;
reset role;

rollback;
