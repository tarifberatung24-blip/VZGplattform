do $$
begin
  alter publication supabase_realtime add table public.welcome_desk_checklist_items;
exception
  when duplicate_object then null;
end;
$$;

create index if not exists cases_owner_module_idx on public.cases (owner_id, horizon_module);
