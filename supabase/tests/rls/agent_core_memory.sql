-- RLS test for 20261214230000_agent_core_memory.sql. Synthetic users only.
begin;

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('ac100000-0000-4000-8000-000000000001', 'agent-core-a@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('bc100000-0000-4000-8000-000000000002', 'agent-core-b@example.invalid', 'authenticated', 'authenticated', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

-- User A works in their own conversation.
select set_config('request.jwt.claim.sub', 'ac100000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"ac100000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  insert into public.agent_conversations (id, user_id, profile_id, locale)
  values ('ac200000-0000-4000-8000-000000000001', 'ac100000-0000-4000-8000-000000000001', 'horizon_assistant', 'de');
  insert into public.agent_messages (conversation_id, user_id, role, content)
  values ('ac200000-0000-4000-8000-000000000001', 'ac100000-0000-4000-8000-000000000001', 'user', 'Wie viele Fristen habe ich?');
  insert into public.agent_action_requests (id, conversation_id, user_id, action, payload)
  values ('ac300000-0000-4000-8000-000000000001', 'ac200000-0000-4000-8000-000000000001', 'ac100000-0000-4000-8000-000000000001', 'propose_provider_switch', '{"tariff_id":"sbx_fix_24"}');
  insert into public.agent_client_profiles (user_id, annual_consumption_kwh, tariff_preference, current_price_cents_per_kwh)
  values ('ac100000-0000-4000-8000-000000000001', 2400, 'green', 34.5);

  select count(*) into v_count from public.agent_messages where conversation_id = 'ac200000-0000-4000-8000-000000000001';
  if v_count <> 1 then raise exception 'RLS_TEST_FAILED: owner must read own messages'; end if;

  -- A user can never write usage (the budget source).
  begin
    insert into public.agent_usage (conversation_id, user_id, model, prompt_tokens, completion_tokens, cost_usd, cost_eur)
    values ('ac200000-0000-4000-8000-000000000001', 'ac100000-0000-4000-8000-000000000001', 'deepseek-flash', 1, 1, 0, 0);
    raise exception 'RLS_TEST_FAILED: user must not insert usage';
  exception when insufficient_privilege then null;
  end;

  -- A user can never lower the cost totals.
  begin
    update public.agent_conversations set cost_eur = 0 where id = 'ac200000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: user must not write cost totals';
  exception when insufficient_privilege then null;
  end;

  -- The global spend function is service role only.
  begin
    perform public.agent_core_total_spend_eur();
    raise exception 'RLS_TEST_FAILED: user must not read global spend';
  exception when insufficient_privilege then null;
  end;

  -- Handoff is allowed; reopening is not.
  update public.agent_conversations set status = 'handed_off', handoff_reason = 'user_request', handed_off_at = now()
  where id = 'ac200000-0000-4000-8000-000000000001';
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'RLS_TEST_FAILED: owner must hand off own conversation'; end if;
  begin
    update public.agent_conversations set status = 'active' where id = 'ac200000-0000-4000-8000-000000000001';
    raise exception 'RLS_TEST_FAILED: owner must not reopen a handed-off conversation';
  exception when insufficient_privilege or check_violation then null;
  end;

  -- The owner decides a draft once.
  update public.agent_action_requests set status = 'rejected', decided_at = now() where id = 'ac300000-0000-4000-8000-000000000001';
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'RLS_TEST_FAILED: owner must decide own draft'; end if;
  update public.agent_action_requests set status = 'submitted_sandbox' where id = 'ac300000-0000-4000-8000-000000000001';
  get diagnostics v_count = row_count;
  if v_count <> 0 then raise exception 'RLS_TEST_FAILED: a decided draft must not change again'; end if;
end;
$$;

reset role;

-- User B sees nothing of A and cannot write into A's conversation.
select set_config('request.jwt.claim.sub', 'bc100000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"bc100000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
declare v_count integer;
begin
  select (select count(*) from public.agent_conversations) + (select count(*) from public.agent_messages)
       + (select count(*) from public.agent_action_requests) + (select count(*) from public.agent_client_profiles)
       + (select count(*) from public.agent_usage)
  into v_count;
  if v_count <> 0 then raise exception 'RLS_TEST_FAILED: other user must not read agent rows'; end if;

  begin
    insert into public.agent_messages (conversation_id, user_id, role, content)
    values ('ac200000-0000-4000-8000-000000000001', 'bc100000-0000-4000-8000-000000000002', 'user', 'x');
    raise exception 'RLS_TEST_FAILED: other user must not write into a foreign conversation';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;

-- The service role records usage; the trigger adds it to the conversation totals.
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

do $$
declare v_total numeric; v_prompt bigint;
begin
  insert into public.agent_usage (conversation_id, user_id, model, prompt_tokens, completion_tokens, cache_hit_tokens, cost_usd, cost_eur)
  values ('ac200000-0000-4000-8000-000000000001', 'ac100000-0000-4000-8000-000000000001', 'deepseek-flash', 1000, 200, 400, 0.00042, 0.000399);
  select prompt_tokens into v_prompt from public.agent_conversations where id = 'ac200000-0000-4000-8000-000000000001';
  if v_prompt <> 1000 then raise exception 'RLS_TEST_FAILED: trigger must add usage to the conversation'; end if;
  select public.agent_core_total_spend_eur() into v_total;
  if v_total <> 0.000399 then raise exception 'RLS_TEST_FAILED: total spend must sum usage'; end if;
end;
$$;

reset role;
rollback;
