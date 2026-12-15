create table public.ai_agent_configs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  agent_key text not null check (agent_key in ('research', 'planning', 'lead_discovery', 'assistant')),
  provider text not null check (provider in ('openai', 'gemini')),
  model_id text not null check (length(btrim(model_id)) between 1 and 120),
  enabled boolean not null default false,
  max_input_tokens integer not null default 12000 check (max_input_tokens between 1 and 1000000),
  max_output_tokens integer not null default 2000 check (max_output_tokens between 1 and 32768),
  timeout_ms integer not null default 30000 check (timeout_ms between 1000 and 120000),
  max_run_cost_usd numeric(18, 8) not null default 1 check (max_run_cost_usd > 0),
  daily_budget_usd numeric(18, 8) check (daily_budget_usd is null or daily_budget_usd > 0),
  monthly_budget_usd numeric(18, 8) check (monthly_budget_usd is null or monthly_budget_usd > 0),
  capability_verified_at timestamptz,
  capability_source text check (capability_source is null or length(capability_source) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_agent_configs_owner_agent_key unique (owner_id, agent_key),
  constraint ai_agent_configs_id_owner_key unique (id, owner_id)
);

create table public.ai_owner_budgets (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  daily_budget_usd numeric(18, 8) check (daily_budget_usd is null or daily_budget_usd > 0),
  monthly_budget_usd numeric(18, 8) check (monthly_budget_usd is null or monthly_budget_usd > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_agent_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  agent_key text not null check (agent_key in ('research', 'planning', 'lead_discovery', 'assistant')),
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  provider text check (provider in ('openai', 'gemini')),
  model_id text,
  idempotency_key text,
  summary text check (summary is null or length(summary) <= 500),
  error_code text check (error_code is null or length(error_code) <= 64),
  input_digest text check (input_digest is null or length(input_digest) <= 128),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  constraint ai_agent_runs_id_owner_key unique (id, owner_id)
);
create unique index ai_agent_runs_idempotency_key on public.ai_agent_runs (owner_id, agent_key, idempotency_key)
  where idempotency_key is not null;

create table public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  run_id uuid not null,
  provider text not null check (provider in ('openai', 'gemini')),
  model_id text not null,
  attempt integer not null check (attempt > 0),
  provider_request_id text,
  input_tokens bigint check (input_tokens is null or input_tokens >= 0),
  output_tokens bigint check (output_tokens is null or output_tokens >= 0),
  cached_input_tokens bigint check (cached_input_tokens is null or cached_input_tokens >= 0),
  reasoning_tokens bigint check (reasoning_tokens is null or reasoning_tokens >= 0),
  estimated_cost_usd numeric(18, 8) not null check (estimated_cost_usd >= 0),
  pricing_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(pricing_snapshot) = 'object'),
  cost_is_estimate boolean not null default true,
  recorded_at timestamptz not null default now(),
  constraint ai_usage_events_run_owner_fk foreign key (run_id, owner_id)
    references public.ai_agent_runs (id, owner_id) on delete cascade,
  constraint ai_usage_events_run_attempt_key unique (run_id, attempt)
);

create table public.ai_budget_reservations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  run_id uuid not null,
  reserved_usd numeric(18, 8) not null check (reserved_usd > 0),
  settled_cost_usd numeric(18, 8) check (settled_cost_usd is null or settled_cost_usd >= 0),
  status text not null default 'reserved' check (status in ('reserved', 'settled', 'released', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  settled_at timestamptz,
  constraint ai_budget_reservations_run_owner_fk foreign key (run_id, owner_id)
    references public.ai_agent_runs (id, owner_id) on delete cascade,
  constraint ai_budget_reservations_id_owner_key unique (id, owner_id)
);

create function public.start_ai_run(p_agent_key text, p_idempotency_key text)
returns table(run_id uuid, provider text, model_id text, max_input_tokens integer, max_output_tokens integer, timeout_ms integer, max_run_cost_usd numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) not between 1 and 160 then
    raise exception 'invalid idempotency key' using errcode = '22023';
  end if;
  return query
    with config as (
      select c.agent_key, c.provider, c.model_id, c.max_input_tokens, c.max_output_tokens, c.timeout_ms, c.max_run_cost_usd
      from public.ai_agent_configs c
      where c.owner_id = v_owner_id and c.agent_key = p_agent_key and c.enabled
    ), created as (
      insert into public.ai_agent_runs (owner_id, agent_key, status, provider, model_id, idempotency_key)
      select v_owner_id, c.agent_key, 'running', c.provider, c.model_id, p_idempotency_key from config c
      on conflict (owner_id, agent_key, idempotency_key) where idempotency_key is not null
      do update set status = 'running'
        where public.ai_agent_runs.status = 'queued'
      returning id, ai_agent_runs.agent_key
    )
    select created.id, config.provider, config.model_id, config.max_input_tokens, config.max_output_tokens, config.timeout_ms, config.max_run_cost_usd
    from created join config using (agent_key);
end;
$$;

create function public.finish_ai_run(p_run_id uuid, p_status text, p_summary text default null, p_error_code text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_status not in ('succeeded', 'failed', 'cancelled') or (p_summary is not null and length(p_summary) > 500)
    or (p_error_code is not null and length(p_error_code) > 64) then
    raise exception 'invalid run update' using errcode = '22023';
  end if;
  update public.ai_agent_runs set status = p_status,
    summary = p_summary, error_code = p_error_code,
    started_at = coalesce(started_at, created_at), completed_at = now()
  where id = p_run_id and owner_id = auth.uid() and status in ('queued', 'running');
  if not found then raise exception 'active run not found' using errcode = 'P0002'; end if;
end;
$$;

create index ai_agent_runs_owner_created_idx on public.ai_agent_runs (owner_id, created_at desc);
create index ai_usage_events_owner_recorded_idx on public.ai_usage_events (owner_id, recorded_at desc);
create index ai_usage_events_run_idx on public.ai_usage_events (owner_id, run_id);
create index ai_budget_reservations_owner_status_idx on public.ai_budget_reservations (owner_id, status, created_at);

create trigger ai_agent_configs_updated_at before update on public.ai_agent_configs
  for each row execute function public.set_updated_at();
create trigger ai_owner_budgets_updated_at before update on public.ai_owner_budgets
  for each row execute function public.set_updated_at();

alter table public.ai_agent_configs enable row level security;
alter table public.ai_owner_budgets enable row level security;
alter table public.ai_agent_runs enable row level security;
alter table public.ai_usage_events enable row level security;
alter table public.ai_budget_reservations enable row level security;

create policy "Owner manages own AI configuration" on public.ai_agent_configs for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owner manages own AI budget settings" on public.ai_owner_budgets for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owner reads own AI runs" on public.ai_agent_runs for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner reads own AI usage" on public.ai_usage_events for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner reads own AI budget reservations" on public.ai_budget_reservations for select to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.ai_agent_configs, public.ai_owner_budgets, public.ai_agent_runs, public.ai_usage_events, public.ai_budget_reservations from anon, authenticated;
grant select, insert, update on public.ai_agent_configs, public.ai_owner_budgets to authenticated;
grant select on public.ai_agent_runs, public.ai_usage_events, public.ai_budget_reservations to authenticated;

create function public.reserve_ai_budget(p_run_id uuid, p_reserved_usd numeric)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_agent_key text;
  v_daily_limit numeric;
  v_monthly_limit numeric;
  v_owner_daily_limit numeric;
  v_owner_monthly_limit numeric;
  v_owner_daily_used numeric;
  v_owner_monthly_used numeric;
  v_owner_daily_reserved numeric;
  v_owner_monthly_reserved numeric;
  v_run_limit numeric;
  v_reservation_id uuid := gen_random_uuid();
  v_daily_used numeric;
  v_monthly_used numeric;
  v_run_used numeric;
  v_daily_reserved numeric;
  v_monthly_reserved numeric;
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_reserved_usd is null or p_reserved_usd <= 0 then raise exception 'invalid reservation amount' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  update public.ai_budget_reservations set status = 'expired', settled_at = now()
    where owner_id = v_owner_id and status = 'reserved' and expires_at <= now();
  select r.agent_key, c.daily_budget_usd, c.monthly_budget_usd, c.max_run_cost_usd
    into v_agent_key, v_daily_limit, v_monthly_limit, v_run_limit
    from public.ai_agent_runs r
    join public.ai_agent_configs c on c.owner_id = r.owner_id and c.agent_key = r.agent_key and c.enabled
    where r.id = p_run_id and r.owner_id = v_owner_id and r.status in ('queued', 'running');
  if v_agent_key is null then raise exception 'run or enabled configuration not found' using errcode = 'P0002'; end if;
  if p_reserved_usd > v_run_limit then raise exception 'run budget exceeded' using errcode = '22003'; end if;
  select b.daily_budget_usd, b.monthly_budget_usd into v_owner_daily_limit, v_owner_monthly_limit
    from public.ai_owner_budgets b where b.owner_id = v_owner_id;
  select coalesce(sum(u.estimated_cost_usd), 0) into v_daily_used from public.ai_usage_events u
    join public.ai_agent_runs r on r.id = u.run_id and r.owner_id = u.owner_id
    where u.owner_id = v_owner_id and r.agent_key = v_agent_key and u.recorded_at >= date_trunc('day', now());
  select coalesce(sum(u.estimated_cost_usd), 0) into v_monthly_used from public.ai_usage_events u
    join public.ai_agent_runs r on r.id = u.run_id and r.owner_id = u.owner_id
    where u.owner_id = v_owner_id and r.agent_key = v_agent_key and u.recorded_at >= date_trunc('month', now());
  select coalesce(sum(b.reserved_usd), 0) into v_daily_reserved from public.ai_budget_reservations b
    join public.ai_agent_runs r on r.id = b.run_id and r.owner_id = b.owner_id
    where b.owner_id = v_owner_id and r.agent_key = v_agent_key and b.status = 'reserved' and b.expires_at > now() and b.created_at >= date_trunc('day', now());
  select coalesce(sum(b.reserved_usd), 0) into v_monthly_reserved from public.ai_budget_reservations b
    join public.ai_agent_runs r on r.id = b.run_id and r.owner_id = b.owner_id
    where b.owner_id = v_owner_id and r.agent_key = v_agent_key and b.status = 'reserved' and b.expires_at > now() and b.created_at >= date_trunc('month', now());
  select coalesce(sum(u.estimated_cost_usd), 0) into v_owner_daily_used from public.ai_usage_events u
    where u.owner_id = v_owner_id and u.recorded_at >= date_trunc('day', now());
  select coalesce(sum(u.estimated_cost_usd), 0) into v_owner_monthly_used from public.ai_usage_events u
    where u.owner_id = v_owner_id and u.recorded_at >= date_trunc('month', now());
  select coalesce(sum(b.reserved_usd), 0) into v_owner_daily_reserved from public.ai_budget_reservations b
    where b.owner_id = v_owner_id and b.status = 'reserved' and b.expires_at > now() and b.created_at >= date_trunc('day', now());
  select coalesce(sum(b.reserved_usd), 0) into v_owner_monthly_reserved from public.ai_budget_reservations b
    where b.owner_id = v_owner_id and b.status = 'reserved' and b.expires_at > now() and b.created_at >= date_trunc('month', now());
  select coalesce(sum(b.reserved_usd), 0) into v_run_used from public.ai_budget_reservations b
    where b.owner_id = v_owner_id and b.run_id = p_run_id and b.status = 'reserved' and b.expires_at > now();
  select v_run_used + coalesce(sum(u.estimated_cost_usd), 0) into v_run_used from public.ai_usage_events u
    where u.owner_id = v_owner_id and u.run_id = p_run_id;
  if v_run_used + p_reserved_usd > v_run_limit then raise exception 'run budget exhausted' using errcode = '22003'; end if;
  if v_daily_limit is not null and v_daily_used + v_daily_reserved + p_reserved_usd > v_daily_limit then raise exception 'daily budget exhausted' using errcode = '22003'; end if;
  if v_monthly_limit is not null and v_monthly_used + v_monthly_reserved + p_reserved_usd > v_monthly_limit then raise exception 'monthly budget exhausted' using errcode = '22003'; end if;
  if v_owner_daily_limit is not null and v_owner_daily_used + v_owner_daily_reserved + p_reserved_usd > v_owner_daily_limit then raise exception 'owner daily budget exhausted' using errcode = '22003'; end if;
  if v_owner_monthly_limit is not null and v_owner_monthly_used + v_owner_monthly_reserved + p_reserved_usd > v_owner_monthly_limit then raise exception 'owner monthly budget exhausted' using errcode = '22003'; end if;
  insert into public.ai_budget_reservations (id, owner_id, run_id, reserved_usd)
    values (v_reservation_id, v_owner_id, p_run_id, p_reserved_usd);
  return v_reservation_id;
end;
$$;

create function public.settle_ai_budget(
  p_reservation_id uuid, p_provider text, p_model_id text, p_attempt integer,
  p_provider_request_id text, p_input_tokens bigint, p_output_tokens bigint,
  p_cached_input_tokens bigint, p_reasoning_tokens bigint, p_cost_usd numeric,
  p_pricing_snapshot jsonb, p_cost_is_estimate boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_run_id uuid;
  v_reserved numeric;
  v_usage_id uuid := gen_random_uuid();
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_provider not in ('openai', 'gemini') or p_attempt <= 0 or p_cost_usd is null or p_cost_usd < 0
    or p_pricing_snapshot is null or jsonb_typeof(p_pricing_snapshot) <> 'object' then
    raise exception 'invalid usage settlement' using errcode = '22023';
  end if;
  select b.run_id, b.reserved_usd into v_run_id, v_reserved
    from public.ai_budget_reservations b
    where b.id = p_reservation_id and b.owner_id = v_owner_id and b.status = 'reserved'
    for update;
  if v_run_id is null then raise exception 'active reservation not found' using errcode = 'P0002'; end if;
  insert into public.ai_usage_events (
    id, owner_id, run_id, provider, model_id, attempt, provider_request_id,
    input_tokens, output_tokens, cached_input_tokens, reasoning_tokens,
    estimated_cost_usd, pricing_snapshot, cost_is_estimate
  ) values (
    v_usage_id, v_owner_id, v_run_id, p_provider, p_model_id, p_attempt, p_provider_request_id,
    p_input_tokens, p_output_tokens, p_cached_input_tokens, p_reasoning_tokens,
    least(p_cost_usd, v_reserved), p_pricing_snapshot, p_cost_is_estimate or p_cost_usd > v_reserved
  );
  update public.ai_budget_reservations set status = 'settled', settled_cost_usd = least(p_cost_usd, v_reserved), settled_at = now()
    where id = p_reservation_id;
  return v_usage_id;
end;
$$;

create function public.release_ai_budget(p_reservation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update public.ai_budget_reservations set status = 'released', settled_at = now()
    where id = p_reservation_id and owner_id = auth.uid() and status = 'reserved';
end;
$$;

revoke all on function public.reserve_ai_budget(uuid, numeric) from public, anon;
revoke all on function public.settle_ai_budget(uuid, text, text, integer, text, bigint, bigint, bigint, bigint, numeric, jsonb, boolean) from public, anon;
revoke all on function public.release_ai_budget(uuid) from public, anon;
revoke all on function public.start_ai_run(text, text) from public, anon;
revoke all on function public.finish_ai_run(uuid, text, text, text) from public, anon;
grant execute on function public.reserve_ai_budget(uuid, numeric) to authenticated;
grant execute on function public.settle_ai_budget(uuid, text, text, integer, text, bigint, bigint, bigint, bigint, numeric, jsonb, boolean) to authenticated;
grant execute on function public.release_ai_budget(uuid) to authenticated;
grant execute on function public.start_ai_run(text, text) to authenticated;
grant execute on function public.finish_ai_run(uuid, text, text, text) to authenticated;
