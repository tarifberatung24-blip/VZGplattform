-- HORIZON organizations: tenant isolation and opt-in case sharing.
--
-- Run only against a disposable local/staging database after applying all
-- migrations up to and including
--   supabase/migrations/20261112090000_horizon_organizations_rls.sql
--   supabase/migrations/20261112090100_horizon_audit_events_retention.sql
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

-- Users: O owner, A admin, M member, W1/W2 workers of org 1; P owns org 2; X outsider.
insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data)
select u.id::uuid, u.email, 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb
from (values
  ('00000000-0000-4000-8000-0000000000a1', 'org-owner@example.invalid'),
  ('00000000-0000-4000-8000-0000000000a2', 'org-admin@example.invalid'),
  ('00000000-0000-4000-8000-0000000000a3', 'org-member@example.invalid'),
  ('00000000-0000-4000-8000-0000000000b1', 'worker-1@example.invalid'),
  ('00000000-0000-4000-8000-0000000000b2', 'worker-2@example.invalid'),
  ('00000000-0000-4000-8000-0000000000c1', 'org2-owner@example.invalid'),
  ('00000000-0000-4000-8000-0000000000d1', 'outsider@example.invalid')
) as u(id, email);

create temp table ids (k text primary key, v uuid) on commit drop;
grant select, insert on ids to authenticated;

set local role authenticated;

-- ---------------------------------------------------------------------------
-- organization creation and membership management
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
insert into ids values ('org1', public.create_organization('Org One GmbH'));
select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
insert into ids values ('org2', public.create_organization('Org Two GmbH'));

select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
insert into public.organization_members (organization_id, user_id, role)
select v, '00000000-0000-4000-8000-0000000000a2', 'admin' from ids where k = 'org1';

-- admin adds the rest of the roster
select pg_temp.login('00000000-0000-4000-8000-0000000000a2');
insert into public.organization_members (organization_id, user_id, role)
select ids.v, m.u::uuid, m.r from ids, (values
  ('00000000-0000-4000-8000-0000000000a3', 'member'),
  ('00000000-0000-4000-8000-0000000000b1', 'worker'),
  ('00000000-0000-4000-8000-0000000000b2', 'worker')
) as m(u, r) where ids.k = 'org1';

do $$
declare n int;
begin
  -- admin cannot create another owner
  begin
    insert into public.organization_members (organization_id, user_id, role)
    select v, '00000000-0000-4000-8000-0000000000d1', 'owner' from ids where k = 'org1';
    perform pg_temp.check(false, 'admin granted the owner role');
  exception when insufficient_privilege then null;
  end;
  -- admin cannot demote the owner
  update public.organization_members set role = 'worker'
  where user_id = '00000000-0000-4000-8000-0000000000a1';
  get diagnostics n = row_count;
  perform pg_temp.check(n = 0, 'admin demoted the owner');
end;
$$;

select pg_temp.login('00000000-0000-4000-8000-0000000000a3');
do $$
begin
  begin
    insert into public.organization_members (organization_id, user_id, role)
    select v, '00000000-0000-4000-8000-0000000000d1', 'worker' from ids where k = 'org1';
    perform pg_temp.check(false, 'member added a member');
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- worker sees only their own membership row; outsider sees no organization
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select pg_temp.check((select count(*) from public.organization_members) = 1, 'worker sees the roster');
select pg_temp.check((select count(*) from public.organizations) = 1, 'worker does not see own organization');
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select pg_temp.check((select count(*) from public.organizations) = 0, 'outsider sees an organization');
select pg_temp.check((select count(*) from public.organization_members) = 0, 'outsider sees memberships');
select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
select pg_temp.check((select count(*) from public.organization_members) = 1, 'org2 owner sees org1 roster');

-- the last owner cannot leave
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
do $$
begin
  begin
    delete from public.organization_members where user_id = '00000000-0000-4000-8000-0000000000a1';
    perform pg_temp.check(false, 'last owner left the organization');
  exception when check_violation then null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- cases: opt-in sharing at creation
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
insert into public.cases (owner_id, title, intent) values
  ('00000000-0000-4000-8000-0000000000b1', 'W1 private', 'reply');
insert into public.cases (owner_id, title, intent, organization_id)
select '00000000-0000-4000-8000-0000000000b1', 'W1 shared', 'reply', v from ids where k = 'org1';
select pg_temp.login('00000000-0000-4000-8000-0000000000b2');
insert into public.cases (owner_id, title, intent, organization_id)
select '00000000-0000-4000-8000-0000000000b2', 'W2 shared', 'reply', v from ids where k = 'org1';

-- outsider cannot share into an organization they do not belong to
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
do $$
begin
  begin
    insert into public.cases (owner_id, title, intent, organization_id)
    select '00000000-0000-4000-8000-0000000000d1', 'X forged', 'reply', v from ids where k = 'org1';
    perform pg_temp.check(false, 'outsider shared a case into org1');
  exception when insufficient_privilege then null;
  end;
end;
$$;
insert into public.cases (owner_id, title, intent) values
  ('00000000-0000-4000-8000-0000000000d1', 'X private', 'reply');

reset role;
insert into ids select 'c_w1_private', id from public.cases where title = 'W1 private';
insert into ids select 'c_w1_shared', id from public.cases where title = 'W1 shared';
insert into ids select 'c_w2_shared', id from public.cases where title = 'W2 shared';

-- Child rows for the shared and the private W1 case, written as the owner.
-- The fixture even tries to forge organization_id; the trigger overrides it.
insert into public.source_documents (owner_id, case_id, path, mime, size_bytes, sha256, organization_id)
select '00000000-0000-4000-8000-0000000000b1', c.v, '00000000-0000-4000-8000-0000000000b1/' || c.v || '/a.pdf', 'application/pdf', 8, repeat('a', 64),
       (select v from ids where k = 'org2')
from ids c where c.k in ('c_w1_shared', 'c_w1_private');
insert into public.case_messages (owner_id, case_id, role, locale, content)
select '00000000-0000-4000-8000-0000000000b1', v, 'user', 'bg', 'msg ' || k
from ids where k in ('c_w1_shared', 'c_w1_private');
insert into public.tasks (owner_id, case_id, type, status)
select '00000000-0000-4000-8000-0000000000b1', v, 'reminder', 'pending'
from ids where k in ('c_w1_shared', 'c_w1_private');
insert into public.correspondence_drafts (owner_id, case_id, version, subject_de, body_de, model,
                                          prompt_version, input_facts_hash, content_hash)
select '00000000-0000-4000-8000-0000000000b1', v, 1, 'Betreff', 'Text', 'test', 'v1', repeat('a', 64),
       md5(k) || md5(k)
from ids where k in ('c_w1_shared', 'c_w1_private');
insert into public.approvals (user_id, draft_id, approved_hash)
select owner_id, id, content_hash from public.correspondence_drafts
where owner_id = '00000000-0000-4000-8000-0000000000b1';
insert into public.audit_events (actor_id, case_id, action)
select '00000000-0000-4000-8000-0000000000b1', v, 'case_created'
from ids where k in ('c_w1_shared', 'c_w1_private');

select pg_temp.check(
  (select count(*) from public.source_documents d join ids on ids.k = 'org1'
   where d.organization_id = ids.v) = 1,
  'source_documents did not inherit organization_id from the case');
select pg_temp.check(
  (select count(*) from public.approvals a join ids on ids.k = 'org1'
   where a.organization_id = ids.v) = 1,
  'approvals did not inherit organization_id from the draft');
select pg_temp.check(
  (select count(*) from public.source_documents
   where organization_id is null and owner_id = '00000000-0000-4000-8000-0000000000b1') = 1,
  'private child row got an organization_id');

-- organization_id is immutable even for the table owner / service_role
do $$
begin
  begin
    update public.cases set organization_id = null where title = 'W1 shared';
    perform pg_temp.check(false, 'cases.organization_id changed after creation');
  exception when insufficient_privilege then null;
  end;
  begin
    update public.tasks set organization_id = null where organization_id is not null;
    perform pg_temp.check(false, 'tasks.organization_id changed');
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;

-- ---------------------------------------------------------------------------
-- visibility matrix
-- ---------------------------------------------------------------------------
do $$
declare
  staff uuid;
begin
  foreach staff in array array[
    '00000000-0000-4000-8000-0000000000a1',
    '00000000-0000-4000-8000-0000000000a2',
    '00000000-0000-4000-8000-0000000000a3']::uuid[]
  loop
    perform pg_temp.login(staff);
    perform pg_temp.check((select count(*) from public.cases) = 2,
      format('staff %s does not see exactly the 2 shared cases', staff));
    perform pg_temp.check(not exists (select 1 from public.cases where title = 'W1 private'),
      'staff sees a private case');
    perform pg_temp.check((select count(*) from public.source_documents) = 1, 'staff documents');
    perform pg_temp.check((select count(*) from public.case_messages) = 1, 'staff messages');
    perform pg_temp.check((select count(*) from public.tasks) = 1, 'staff tasks');
    perform pg_temp.check((select count(*) from public.correspondence_drafts) = 1, 'staff drafts');
    perform pg_temp.check((select count(*) from public.approvals) = 1, 'staff approvals');
  end loop;
end;
$$;

-- audit trail of shared cases: owner/admin only
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
select pg_temp.check((select count(*) from public.audit_events) = 1, 'owner audit visibility');
select pg_temp.login('00000000-0000-4000-8000-0000000000a2');
select pg_temp.check((select count(*) from public.audit_events) = 1, 'admin audit visibility');
select pg_temp.login('00000000-0000-4000-8000-0000000000a3');
select pg_temp.check((select count(*) from public.audit_events) = 0, 'member sees audit events');

-- staff have read-only access: they cannot change a worker's shared case
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
do $$
declare n int;
begin
  update public.cases set title = 'hijacked' where title = 'W1 shared';
  get diagnostics n = row_count;
  perform pg_temp.check(n = 0, 'org owner updated a worker case');
end;
$$;

-- workers see only their own cases, never a colleague's shared case
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select pg_temp.check((select count(*) from public.cases) = 2, 'W1 own cases');
select pg_temp.check(not exists (select 1 from public.cases where title = 'W2 shared'), 'W1 sees W2 case');
select pg_temp.login('00000000-0000-4000-8000-0000000000b2');
select pg_temp.check((select count(*) from public.cases) = 1, 'W2 own cases');
select pg_temp.check((select count(*) from public.source_documents) = 0, 'W2 sees W1 documents');

-- other tenants and outsiders see nothing of org1
select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
select pg_temp.check((select count(*) from public.cases) = 0, 'org2 owner sees org1 cases');
select pg_temp.check((select count(*) from public.audit_events) = 0, 'org2 owner sees org1 audit');
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select pg_temp.check((select count(*) from public.cases) = 1, 'outsider sees foreign cases');

-- a worker cannot change organization_id (no column grant)
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
do $$
begin
  begin
    update public.cases set organization_id = null where title = 'W1 shared';
    perform pg_temp.check(false, 'worker changed organization_id');
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- leaving the organization ends the employer's view of the worker's cases
delete from public.organization_members where user_id = '00000000-0000-4000-8000-0000000000b1';
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
select pg_temp.check((select count(*) from public.cases) = 1, 'staff still see a departed worker case');
select pg_temp.check((select count(*) from public.source_documents) = 0, 'staff still see departed worker documents');

-- the departed worker keeps full access to their own cases
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select pg_temp.check((select count(*) from public.cases) = 2, 'departed worker lost own cases');

reset role;

-- GDPR erasure of the sole owner is never blocked by the last-owner guard
delete from auth.users where id = '00000000-0000-4000-8000-0000000000a1';
select pg_temp.check(
  not exists (select 1 from public.organization_members where user_id = '00000000-0000-4000-8000-0000000000a1'),
  'deleting the sole owner left a membership behind');
select pg_temp.check(
  (select created_by from public.organizations o join ids on ids.k = 'org1' and o.id = ids.v) is null,
  'organizations.created_by not cleared on user deletion');

\echo 'horizon_organizations_isolation: all assertions passed'
rollback;
