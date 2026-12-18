create or replace function public.create_project_from_template(
  p_client_id uuid,
  p_name text,
  p_description text,
  p_starts_on date,
  p_due_on date,
  p_template_key text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := (select auth.uid());
  v_project_id uuid;
  v_template jsonb := '[]'::jsonb;
  v_milestone jsonb;
  v_task jsonb;
  v_milestone_id uuid;
begin
  if v_owner_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_name is null or length(btrim(p_name)) not between 2 and 160
    or (p_description is not null and length(p_description) > 3000)
    or (p_starts_on is not null and p_due_on is not null and p_due_on < p_starts_on) then
    raise exception 'Invalid project details' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.clients as c
    where c.id = p_client_id and c.owner_id = v_owner_id
  ) then
    raise exception 'Client unavailable' using errcode = '42501';
  end if;

  case p_template_key
    when 'blank' then v_template := '[]'::jsonb;
    when 'website_landing_page' then v_template := '[
      {"title":"Discovery & scope","tasks":["Confirm goals and audience","Gather content and requirements"]},
      {"title":"Design","tasks":["Create page structure","Review and approve visual direction"]},
      {"title":"Build","tasks":["Implement approved pages","Connect forms and integrations"]},
      {"title":"QA & launch","tasks":["Test responsive layouts","Publish and verify the live site"]}
    ]'::jsonb;
    when 'brand_identity' then v_template := '[
      {"title":"Discovery","tasks":["Collect references and inputs","Confirm positioning and audience"]},
      {"title":"Creative direction","tasks":["Present initial concepts","Approve a visual direction"]},
      {"title":"Identity design","tasks":["Develop logo and visual system","Review final design refinements"]},
      {"title":"Handoff","tasks":["Prepare final brand assets","Deliver usage guidelines"]}
    ]'::jsonb;
    when 'ai_workflow_delivery' then v_template := '[
      {"title":"Requirements","tasks":["Map the current process","Confirm success criteria and safeguards"]},
      {"title":"Workflow build","tasks":["Configure the workflow","Connect approved services"]},
      {"title":"Testing","tasks":["Run representative scenarios","Resolve issues and confirm safeguards"]},
      {"title":"Handoff","tasks":["Document operation and recovery","Review the workflow with the client"]}
    ]'::jsonb;
    else raise exception 'Unknown project template' using errcode = '22023';
  end case;

  if jsonb_typeof(v_template) <> 'array' or jsonb_array_length(v_template) > 4 then
    raise exception 'Invalid project template' using errcode = '22023';
  end if;

  insert into public.projects (owner_id, client_id, name, description, starts_on, due_on)
  values (v_owner_id, p_client_id, btrim(p_name), nullif(btrim(p_description), ''), p_starts_on, p_due_on)
  returning id into v_project_id;

  for v_milestone in select value from jsonb_array_elements(v_template)
  loop
    if jsonb_typeof(v_milestone -> 'tasks') <> 'array'
      or jsonb_array_length(v_milestone -> 'tasks') > 3
      or length(v_milestone ->> 'title') not between 2 and 160 then
      raise exception 'Invalid project template milestone' using errcode = '22023';
    end if;

    insert into public.project_milestones (owner_id, project_id, title)
    values (v_owner_id, v_project_id, v_milestone ->> 'title')
    returning id into v_milestone_id;

    for v_task in select value from jsonb_array_elements(v_milestone -> 'tasks')
    loop
      if jsonb_typeof(v_task) <> 'string' or length(v_task #>> '{}') not between 2 and 160 then
        raise exception 'Invalid project template task' using errcode = '22023';
      end if;
      insert into public.tasks (owner_id, project_id, milestone_id, title)
      values (v_owner_id, v_project_id, v_milestone_id, v_task #>> '{}');
    end loop;
  end loop;

  return v_project_id;
end;
$$;

revoke all on function public.create_project_from_template(uuid, text, text, date, date, text) from public, anon, authenticated;
grant execute on function public.create_project_from_template(uuid, text, text, date, date, text) to authenticated;
