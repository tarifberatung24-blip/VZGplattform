create table if not exists public.welcome_desk_site_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid not null,
  sender_role text not null check (sender_role in ('manager', 'worker')),
  status_tag text check (status_tag is null or status_tag in ('on_site', 'issue', 'done')),
  original_text text not null check (length(original_text) <= 2000),
  original_lang text not null check (original_lang in ('bg', 'ro', 'de')),
  translated_text_de text not null check (length(translated_text_de) <= 4000),
  translated_text_worker text not null check (length(translated_text_worker) <= 4000),
  created_at timestamptz not null default now(),
  constraint welcome_desk_site_messages_case_owner_fk
    foreign key (case_id, owner_id)
    references public.cases(id, owner_id) on delete cascade
);

create index if not exists welcome_desk_site_messages_case_created_idx
  on public.welcome_desk_site_messages(case_id, created_at);
create index if not exists welcome_desk_site_messages_owner_created_idx
  on public.welcome_desk_site_messages(owner_id, created_at desc);

alter table public.welcome_desk_site_messages enable row level security;

revoke all on public.welcome_desk_site_messages from anon, authenticated;
grant select, insert on public.welcome_desk_site_messages to authenticated;
grant all on public.welcome_desk_site_messages to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'welcome_desk_site_messages'
      and policyname = 'welcome_desk_site_messages_owner_all'
  ) then
    execute $policy$create policy welcome_desk_site_messages_owner_all
      on public.welcome_desk_site_messages
      for all to authenticated
      using ((select auth.uid()) = owner_id)
      with check ((select auth.uid()) = owner_id and sender_role = 'manager')$policy$;
  end if;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.welcome_desk_site_messages;
exception
  when duplicate_object then null;
end;
$$;
