-- Audit L4: a durable, cross-process rate limiter. The in-memory limiter in
-- lib/rate-limit.ts is per process and resets on every deploy; the app uses this
-- RPC when it exists and falls back to the in-memory limiter when it does not.
-- Only the service role may call it: the buckets are not user data and not readable.

create table if not exists public.rate_limit_buckets (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

alter table public.rate_limit_buckets enable row level security;
revoke all on public.rate_limit_buckets from public, anon, authenticated;
-- No policies: with RLS enabled and no policy, only the service role (which bypasses RLS) reads it.

create index if not exists rate_limit_buckets_window_idx on public.rate_limit_buckets(window_start);

create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, remaining integer, retry_after integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_window interval := make_interval(secs => greatest(p_window_seconds, 1));
  v_hits integer;
  v_start timestamptz;
begin
  if p_key is null or length(p_key) = 0 or length(p_key) > 200 then
    raise exception 'invalid rate limit key' using errcode = '22023';
  end if;

  -- One atomic upsert: a fresh window resets the counter, an open window increments it.
  insert into public.rate_limit_buckets as b (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when b.window_start <= now() - v_window then 1 else b.hits + 1 end,
        window_start = case when b.window_start <= now() - v_window then now() else b.window_start end
  returning b.hits, b.window_start into v_hits, v_start;

  -- Cheap housekeeping on about 1% of calls: drop buckets idle for a day.
  if random() < 0.01 then
    delete from public.rate_limit_buckets where window_start < now() - interval '1 day';
  end if;

  allowed := v_hits <= p_limit;
  remaining := greatest(p_limit - v_hits, 0);
  retry_after := case when allowed then 0
                      else greatest(1, ceil(extract(epoch from (v_start + v_window - now())))::integer) end;
  return next;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
