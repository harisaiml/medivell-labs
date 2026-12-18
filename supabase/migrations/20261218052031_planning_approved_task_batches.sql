alter table public.ai_approval_requests
  add column proposal_payload text,
  drop constraint ai_approval_requests_status_check,
  add constraint ai_approval_requests_status_check check (status in ('pending', 'approved', 'denied', 'expired', 'executed')),
  add constraint ai_approval_requests_proposal_payload_check check (
    proposal_payload is null
    or (length(proposal_payload) between 1 and 24000 and jsonb_typeof(proposal_payload::jsonb) = 'object')
  );

create function public.apply_approved_task_batch(p_approval_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_approval public.ai_approval_requests%rowtype;
  v_payload jsonb;
  v_project_id uuid;
  v_task jsonb;
  v_title text;
  v_description text;
  v_priority text;
  v_due_on date;
  v_created integer := 0;
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select * into v_approval from public.ai_approval_requests
    where id = p_approval_id and owner_id = v_owner_id for update;
  if not found or v_approval.action_key <> 'planning.create_tasks'
    or v_approval.status <> 'approved' or v_approval.expires_at <= now()
    or v_approval.decided_at is null or v_approval.proposal_payload is null then
    raise exception 'approved task batch not found' using errcode = '42501';
  end if;
  if encode(extensions.digest(convert_to(v_approval.proposal_payload, 'UTF8'), 'sha256'), 'hex') <> v_approval.arguments_sha256 then
    raise exception 'task batch digest mismatch' using errcode = '22023';
  end if;
  v_payload := v_approval.proposal_payload::jsonb;
  if jsonb_typeof(v_payload) <> 'object' or jsonb_object_length(v_payload) <> 2
    or not (v_payload ? 'projectId') or not (v_payload ? 'tasks')
    or jsonb_typeof(v_payload->'projectId') <> 'string'
    or jsonb_typeof(v_payload->'tasks') <> 'array'
    or jsonb_array_length(v_payload->'tasks') not between 1 and 20 then
    raise exception 'invalid task batch' using errcode = '22023';
  end if;
  v_project_id := (v_payload->>'projectId')::uuid;
  if v_approval.target_ids <> jsonb_build_array(v_project_id::text)
    or not exists (select 1 from public.projects p where p.id = v_project_id and p.owner_id = v_owner_id) then
    raise exception 'project is unavailable' using errcode = '42501';
  end if;

  for v_task in select value from jsonb_array_elements(v_payload->'tasks') loop
    if jsonb_typeof(v_task) <> 'object' or jsonb_object_length(v_task) <> 4
      or not (v_task ? 'title') or not (v_task ? 'description') or not (v_task ? 'priority') or not (v_task ? 'dueOn')
      or jsonb_typeof(v_task->'title') <> 'string'
      or (jsonb_typeof(v_task->'description') not in ('string', 'null'))
      or jsonb_typeof(v_task->'priority') <> 'string'
      or (jsonb_typeof(v_task->'dueOn') not in ('string', 'null')) then
      raise exception 'invalid proposed task fields' using errcode = '22023';
    end if;
    v_title := btrim(v_task->>'title');
    v_description := nullif(btrim(v_task->>'description'), '');
    v_priority := v_task->>'priority';
    if length(v_title) not between 2 and 160 or length(coalesce(v_description, '')) > 500
      or v_priority not in ('low', 'normal', 'high', 'urgent') then
      raise exception 'proposed task is outside allowed limits' using errcode = '22023';
    end if;
    v_due_on := case when jsonb_typeof(v_task->'dueOn') = 'null' then null else (v_task->>'dueOn')::date end;
    insert into public.tasks (owner_id, project_id, title, description, priority, due_on)
      values (v_owner_id, v_project_id, v_title, v_description, v_priority, v_due_on);
    v_created := v_created + 1;
  end loop;

  update public.ai_approval_requests set status = 'executed'
    where id = v_approval.id and owner_id = v_owner_id and status = 'approved';
  if not found then raise exception 'task approval changed during execution' using errcode = '40001'; end if;
  return v_created;
end;
$$;

revoke all on function public.apply_approved_task_batch(uuid) from public, anon;
grant execute on function public.apply_approved_task_batch(uuid) to authenticated;
