-- Rollback for 20261214230000_agent_core_memory.sql.
-- Drops the Agent Core tables, trigger and functions. Agent chat history, usage,
-- drafts and synthetic client profiles are lost; nothing else is touched.
drop function if exists public.agent_core_total_spend_eur();
drop trigger if exists agent_usage_add_to_conversation on public.agent_usage;
drop function if exists public.agent_usage_add_to_conversation();
drop table if exists public.agent_client_profiles;
drop table if exists public.agent_action_requests;
drop table if exists public.agent_usage;
drop table if exists public.agent_messages;
drop table if exists public.agent_conversations;
