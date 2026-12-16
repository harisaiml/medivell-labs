create table public.ai_run_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  run_id uuid not null,
  event_type text not null check (event_type in ('approval_requested', 'approval_decided', 'artifact_created', 'artifact_deleted', 'handoff_issued', 'handoff_receipt')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 4096),
  created_at timestamptz not null default now(),
  constraint ai_run_events_run_owner_fk foreign key (run_id, owner_id)
    references public.ai_agent_runs (id, owner_id) on delete cascade
);

create table public.ai_approval_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  run_id uuid not null,
  action_key text not null check (action_key ~ '^[a-z][a-z0-9_.]{1,79}$'),
  arguments_sha256 text not null check (arguments_sha256 ~ '^[a-f0-9]{64}$'),
  target_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(target_ids) = 'array' and octet_length(target_ids::text) <= 4096),
  preview text not null check (length(preview) between 1 and 1200),
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied', 'expired')),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ai_approval_requests_run_owner_fk foreign key (run_id, owner_id)
    references public.ai_agent_runs (id, owner_id) on delete cascade,
  constraint ai_approval_requests_id_owner_key unique (id, owner_id)
);

create table public.ai_artifacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  run_id uuid not null,
  storage_path text not null unique,
  file_name text not null check (length(file_name) between 1 and 120 and position('/' in file_name) = 0 and position(chr(92) in file_name) = 0),
  media_type text not null check (media_type in ('text/plain', 'text/markdown', 'application/json')),
  size_bytes integer not null check (size_bytes between 1 and 2097152),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  constraint ai_artifacts_run_owner_fk foreign key (run_id, owner_id)
    references public.ai_agent_runs (id, owner_id) on delete cascade,
  constraint ai_artifacts_id_owner_key unique (id, owner_id),
  constraint ai_artifacts_owner_path check (storage_path like owner_id::text || '/' || run_id::text || '/%')
);

create table public.ai_handoff_callbacks (
  token_hash bytea primary key check (octet_length(token_hash) = 32),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  run_id uuid not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ai_handoff_callbacks_run_owner_fk foreign key (run_id, owner_id)
    references public.ai_agent_runs (id, owner_id) on delete cascade
);

create index ai_run_events_owner_run_created_idx on public.ai_run_events (owner_id, run_id, created_at desc);
create index ai_approval_requests_owner_status_created_idx on public.ai_approval_requests (owner_id, status, created_at desc);
create index ai_artifacts_owner_run_created_idx on public.ai_artifacts (owner_id, run_id, created_at desc);
create index ai_handoff_callbacks_expiry_idx on public.ai_handoff_callbacks (expires_at) where consumed_at is null;

alter table public.ai_run_events enable row level security;
alter table public.ai_approval_requests enable row level security;
alter table public.ai_artifacts enable row level security;
alter table public.ai_handoff_callbacks enable row level security;

create policy "Owner reads own AI run events" on public.ai_run_events for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner reads own AI approvals" on public.ai_approval_requests for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner requests own AI approvals" on public.ai_approval_requests for insert to authenticated
  with check ((select auth.uid()) = owner_id and status = 'pending' and decided_at is null
    and expires_at > now() and expires_at <= now() + interval '1 hour');
create policy "Owner reads own AI artifacts" on public.ai_artifacts for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner registers own AI artifacts" on public.ai_artifacts for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner deletes own AI artifacts" on public.ai_artifacts for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.ai_run_events, public.ai_approval_requests, public.ai_artifacts, public.ai_handoff_callbacks from anon, authenticated;
grant select on public.ai_run_events, public.ai_approval_requests, public.ai_artifacts to authenticated;
grant insert on public.ai_approval_requests, public.ai_artifacts to authenticated;
grant delete on public.ai_artifacts to authenticated;

create function public.decide_ai_approval(p_approval_id uuid, p_approve boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_status text;
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update public.ai_approval_requests set
    status = case when expires_at <= now() then 'expired' when p_approve then 'approved' else 'denied' end,
    decided_at = now()
  where id = p_approval_id and owner_id = v_owner_id and status = 'pending'
  returning status into v_status;
  if v_status is null then raise exception 'pending approval not found' using errcode = 'P0002'; end if;
  insert into public.ai_run_events (owner_id, run_id, event_type, metadata)
  select v_owner_id, run_id, 'approval_decided', jsonb_build_object('approval_id', p_approval_id, 'decision', v_status)
    from public.ai_approval_requests where id = p_approval_id and owner_id = v_owner_id;
  return v_status;
end;
$$;

create function public.issue_ai_handoff_callback(p_run_id uuid, p_token_hash text, p_expires_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' or p_expires_at <= now() or p_expires_at > now() + interval '10 minutes' then
    raise exception 'invalid callback token' using errcode = '22023';
  end if;
  insert into public.ai_handoff_callbacks (token_hash, owner_id, run_id, expires_at)
  select decode(p_token_hash, 'hex'), v_owner_id, r.id, p_expires_at
    from public.ai_agent_runs r where r.id = p_run_id and r.owner_id = v_owner_id;
  if not found then raise exception 'run not found' using errcode = 'P0002'; end if;
  insert into public.ai_run_events (owner_id, run_id, event_type, metadata)
    values (v_owner_id, p_run_id, 'handoff_issued', jsonb_build_object('expires_at', p_expires_at));
end;
$$;

create function public.receive_ai_handoff_callback(p_token text, p_receipt text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_callback public.ai_handoff_callbacks%rowtype;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' or p_receipt is null
    or p_receipt not in ('accepted', 'rejected', 'failed') then return false; end if;
  update public.ai_handoff_callbacks set consumed_at = now()
    where token_hash = extensions.digest(convert_to(p_token, 'UTF8'), 'sha256')
      and consumed_at is null and expires_at > now()
    returning * into v_callback;
  if not found then return false; end if;
  insert into public.ai_run_events (owner_id, run_id, event_type, metadata)
    values (v_callback.owner_id, v_callback.run_id, 'handoff_receipt', jsonb_build_object('receipt', p_receipt));
  return true;
end;
$$;

revoke all on function public.decide_ai_approval(uuid, boolean) from public, anon;
revoke all on function public.issue_ai_handoff_callback(uuid, text, timestamptz) from public, anon;
revoke all on function public.receive_ai_handoff_callback(text, text) from public, authenticated;
grant execute on function public.decide_ai_approval(uuid, boolean) to authenticated;
grant execute on function public.issue_ai_handoff_callback(uuid, text, timestamptz) to authenticated;
grant execute on function public.receive_ai_handoff_callback(text, text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-private-artifacts', 'ai-private-artifacts', false, 2097152, array['text/plain', 'text/markdown', 'application/json'])
on conflict (id) do update set public = false, file_size_limit = 2097152,
  allowed_mime_types = array['text/plain', 'text/markdown', 'application/json'];

create policy "Owner reads own private AI artifacts" on storage.objects for select to authenticated
  using (bucket_id = 'ai-private-artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owner uploads own private AI artifacts" on storage.objects for insert to authenticated
  with check (bucket_id = 'ai-private-artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owner deletes own private AI artifacts" on storage.objects for delete to authenticated
  using (bucket_id = 'ai-private-artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);
