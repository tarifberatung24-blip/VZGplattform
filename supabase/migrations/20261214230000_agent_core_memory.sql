-- HORIZON AI Agent Core (AC-1): memory, usage/cost, action drafts and client profiles.
--
-- NOT APPLIED. Written as a file only; the owner applies it through
-- .github/workflows/horizon-apply-migration.yml. Until then the app runs with
-- in-memory persistence (lib/agent-core/store.ts reports persistence = "memory").
--
-- 1. agent_conversations   one row per chat; status active / handed_off / closed and the
--                          running token and cost totals (written by a trigger only).
-- 2. agent_messages        the (redacted) chat history used as the agent's memory.
-- 3. agent_usage           one row per LLM call: prompt / completion / cache-hit tokens and
--                          cost in USD and EUR. Written with the service role only, so a user
--                          can neither lower nor inflate the recorded spend (budget cap).
-- 4. agent_action_requests drafts of state-changing actions (sandbox provider switch) that wait
--                          for the user's explicit confirmation; payload holds ids and a hash.
-- 5. agent_client_profiles synthetic advisory profile: consumption, tariff preference, price.
--                          No names, addresses, meter numbers or contract text.
--
-- Additive and idempotent: new tables, policies, one trigger and one function only.

create table if not exists public.agent_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  profile_id text not null check (profile_id ~ '^[a-z][a-z0-9_]{1,39}$'),
  locale text not null default 'bg' check (locale in ('bg', 'de')),
  status text not null default 'active' check (status in ('active', 'handed_off', 'closed')),
  handoff_reason text check (handoff_reason is null or handoff_reason in ('user_request', 'unresolved', 'validation_failed', 'unsafe_output', 'max_steps')),
  handed_off_at timestamptz,
  prompt_tokens bigint not null default 0 check (prompt_tokens >= 0),
  completion_tokens bigint not null default 0 check (completion_tokens >= 0),
  cache_hit_tokens bigint not null default 0 check (cache_hit_tokens >= 0),
  cost_usd numeric(14, 6) not null default 0 check (cost_usd >= 0),
  cost_eur numeric(14, 6) not null default 0 check (cost_eur >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agent_conversations_user_created_idx on public.agent_conversations (user_id, created_at desc);
-- Staff queue of conversations handed to a human.
create index if not exists agent_conversations_handed_off_idx on public.agent_conversations (handed_off_at) where status = 'handed_off';

create table if not exists public.agent_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.agent_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists agent_messages_conversation_created_idx on public.agent_messages (conversation_id, created_at desc);
create index if not exists agent_messages_user_idx on public.agent_messages (user_id);

create table if not exists public.agent_usage (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.agent_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  model text not null check (char_length(model) between 1 and 80),
  prompt_tokens integer not null check (prompt_tokens >= 0),
  completion_tokens integer not null check (completion_tokens >= 0),
  cache_hit_tokens integer not null default 0 check (cache_hit_tokens >= 0 and cache_hit_tokens <= prompt_tokens),
  cost_usd numeric(14, 6) not null check (cost_usd >= 0),
  cost_eur numeric(14, 6) not null check (cost_eur >= 0),
  created_at timestamptz not null default now()
);
create index if not exists agent_usage_conversation_idx on public.agent_usage (conversation_id);
create index if not exists agent_usage_user_created_idx on public.agent_usage (user_id, created_at desc);

create table if not exists public.agent_action_requests (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.agent_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null check (action in ('propose_provider_switch')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 2000),
  status text not null default 'pending_confirmation' check (status in ('pending_confirmation', 'rejected', 'submitted_sandbox')),
  reference text check (reference is null or char_length(reference) <= 80),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists agent_action_requests_user_created_idx on public.agent_action_requests (user_id, created_at desc);
create index if not exists agent_action_requests_conversation_idx on public.agent_action_requests (conversation_id);

create table if not exists public.agent_client_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  annual_consumption_kwh integer check (annual_consumption_kwh is null or annual_consumption_kwh between 0 and 100000),
  tariff_preference text not null default 'none' check (tariff_preference in ('green', 'fixed_price', 'cheapest', 'none')),
  current_price_cents_per_kwh numeric(6, 2) check (current_price_cents_per_kwh is null or current_price_cents_per_kwh between 0 and 200),
  updated_at timestamptz not null default now()
);

alter table public.agent_conversations enable row level security;
alter table public.agent_messages enable row level security;
alter table public.agent_usage enable row level security;
alter table public.agent_action_requests enable row level security;
alter table public.agent_client_profiles enable row level security;

-- agent_conversations: the owner reads, creates and hands off their own conversations.
drop policy if exists agent_conversations_owner_select on public.agent_conversations;
create policy agent_conversations_owner_select on public.agent_conversations
for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists agent_conversations_owner_insert on public.agent_conversations;
create policy agent_conversations_owner_insert on public.agent_conversations
for insert to authenticated with check ((select auth.uid()) = user_id and status = 'active');
drop policy if exists agent_conversations_owner_update on public.agent_conversations;
create policy agent_conversations_owner_update on public.agent_conversations
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id and status in ('handed_off', 'closed'));

-- agent_messages: own rows in an own conversation.
drop policy if exists agent_messages_owner_select on public.agent_messages;
create policy agent_messages_owner_select on public.agent_messages
for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists agent_messages_owner_insert on public.agent_messages;
create policy agent_messages_owner_insert on public.agent_messages
for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.agent_conversations c where c.id = conversation_id and c.user_id = (select auth.uid()))
);

-- agent_usage: the owner may read their usage; only the service role writes it.
drop policy if exists agent_usage_owner_select on public.agent_usage;
create policy agent_usage_owner_select on public.agent_usage
for select to authenticated using ((select auth.uid()) = user_id);

-- agent_action_requests: own drafts; the owner decides once (pending -> rejected / submitted_sandbox).
drop policy if exists agent_action_requests_owner_select on public.agent_action_requests;
create policy agent_action_requests_owner_select on public.agent_action_requests
for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists agent_action_requests_owner_insert on public.agent_action_requests;
create policy agent_action_requests_owner_insert on public.agent_action_requests
for insert to authenticated with check (
  (select auth.uid()) = user_id
  and status = 'pending_confirmation'
  and exists (select 1 from public.agent_conversations c where c.id = conversation_id and c.user_id = (select auth.uid()) and c.status = 'active')
);
drop policy if exists agent_action_requests_owner_decide on public.agent_action_requests;
create policy agent_action_requests_owner_decide on public.agent_action_requests
for update to authenticated
using ((select auth.uid()) = user_id and status = 'pending_confirmation')
with check ((select auth.uid()) = user_id and status in ('rejected', 'submitted_sandbox'));

-- agent_client_profiles: the owner's own synthetic advisory profile.
drop policy if exists agent_client_profiles_owner_all on public.agent_client_profiles;
create policy agent_client_profiles_owner_all on public.agent_client_profiles
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

revoke all on table public.agent_conversations, public.agent_messages, public.agent_usage, public.agent_action_requests, public.agent_client_profiles from anon;
revoke all on table public.agent_conversations, public.agent_messages, public.agent_usage, public.agent_action_requests, public.agent_client_profiles from authenticated;
grant select on table public.agent_conversations to authenticated;
grant insert (id, user_id, profile_id, locale) on table public.agent_conversations to authenticated;
grant update (status, handoff_reason, handed_off_at) on table public.agent_conversations to authenticated;
grant select, insert on table public.agent_messages to authenticated;
grant select on table public.agent_usage to authenticated;
grant select on table public.agent_action_requests to authenticated;
grant insert (id, conversation_id, user_id, action, payload) on table public.agent_action_requests to authenticated;
grant update (status, reference, decided_at) on table public.agent_action_requests to authenticated;
grant select, insert, update on table public.agent_client_profiles to authenticated;
grant all on table public.agent_conversations, public.agent_messages, public.agent_usage, public.agent_action_requests, public.agent_client_profiles to service_role;

-- Totals on the conversation follow agent_usage; users cannot write the totals directly.
create or replace function public.agent_usage_add_to_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.agent_conversations
  set prompt_tokens = prompt_tokens + new.prompt_tokens,
      completion_tokens = completion_tokens + new.completion_tokens,
      cache_hit_tokens = cache_hit_tokens + new.cache_hit_tokens,
      cost_usd = cost_usd + new.cost_usd,
      cost_eur = cost_eur + new.cost_eur,
      updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;
revoke all on function public.agent_usage_add_to_conversation() from public, anon, authenticated;

drop trigger if exists agent_usage_add_to_conversation on public.agent_usage;
create trigger agent_usage_add_to_conversation
after insert on public.agent_usage
for each row execute function public.agent_usage_add_to_conversation();

-- Cumulative spend of the whole app for the budget cap (AGENT_BUDGET_EUR). Service role only.
create or replace function public.agent_core_total_spend_eur()
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', 'service_role');
begin
  if v_role <> 'service_role' then
    raise exception 'agent_core_total_spend_eur: service role only' using errcode = '42501';
  end if;
  return coalesce((select sum(u.cost_eur) from public.agent_usage u), 0);
end;
$$;
revoke all on function public.agent_core_total_spend_eur() from public, anon, authenticated;
grant execute on function public.agent_core_total_spend_eur() to service_role;
