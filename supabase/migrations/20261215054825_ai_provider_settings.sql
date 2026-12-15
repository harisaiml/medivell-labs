alter table public.ai_agent_configs
  add column pricing_input_micros_per_million bigint,
  add column pricing_cached_input_micros_per_million bigint,
  add column pricing_output_micros_per_million bigint,
  add column pricing_effective_on date,
  add column pricing_source_url text;

alter table public.ai_agent_configs
  add constraint ai_agent_configs_pricing_complete_check check (
    (
      pricing_input_micros_per_million is null
      and pricing_cached_input_micros_per_million is null
      and pricing_output_micros_per_million is null
      and pricing_effective_on is null
      and pricing_source_url is null
    )
    or
    (
      pricing_input_micros_per_million is not null
      and pricing_output_micros_per_million is not null
      and pricing_effective_on is not null
      and pricing_source_url is not null
      and pricing_input_micros_per_million between 0 and 1000000000
      and (pricing_cached_input_micros_per_million is null or pricing_cached_input_micros_per_million between 0 and 1000000000)
      and pricing_output_micros_per_million between 0 and 1000000000
      and pricing_effective_on is not null
      and pricing_source_url ~ '^https://[^[:space:]]+$'
      and length(pricing_source_url) <= 1000
    )
  ),
  add constraint ai_agent_configs_enabled_require_pricing_check check (
    not enabled or (
      pricing_input_micros_per_million is not null
      and pricing_output_micros_per_million is not null
      and pricing_effective_on is not null
      and pricing_source_url is not null
      and capability_verified_at is not null
      and capability_source is not null
    )
  );

drop function public.start_ai_run(text, text);

create function public.start_ai_run(p_agent_key text, p_idempotency_key text)
returns table(
  run_id uuid,
  provider text,
  model_id text,
  max_input_tokens integer,
  max_output_tokens integer,
  timeout_ms integer,
  max_run_cost_usd numeric,
  pricing_input_micros_per_million bigint,
  pricing_cached_input_micros_per_million bigint,
  pricing_output_micros_per_million bigint,
  pricing_effective_on date,
  pricing_source_url text
)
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
      select c.agent_key, c.provider, c.model_id, c.max_input_tokens, c.max_output_tokens,
        c.timeout_ms, c.max_run_cost_usd, c.pricing_input_micros_per_million,
        c.pricing_cached_input_micros_per_million, c.pricing_output_micros_per_million,
        c.pricing_effective_on, c.pricing_source_url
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
    select created.id, config.provider, config.model_id, config.max_input_tokens,
      config.max_output_tokens, config.timeout_ms, config.max_run_cost_usd,
      config.pricing_input_micros_per_million,
      config.pricing_cached_input_micros_per_million,
      config.pricing_output_micros_per_million,
      config.pricing_effective_on, config.pricing_source_url
    from created join config using (agent_key);
end;
$$;

revoke all on function public.start_ai_run(text, text) from public, anon;
grant execute on function public.start_ai_run(text, text) to authenticated;
