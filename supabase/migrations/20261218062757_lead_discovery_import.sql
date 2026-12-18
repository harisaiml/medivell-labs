create function public.import_approved_lead_discovery_batch(p_approval_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_approval public.ai_approval_requests%rowtype;
  v_payload jsonb;
  v_candidate jsonb;
  v_company text;
  v_website text;
  v_host text;
  v_industry text;
  v_country text;
  v_location text;
  v_services text[];
  v_evidence text;
  v_evidence_url text;
  v_count integer := 0;
begin
  if v_owner_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select * into v_approval from public.ai_approval_requests
    where id = p_approval_id and owner_id = v_owner_id for update;
  if not found or v_approval.action_key <> 'lead_discovery.import'
    or v_approval.status <> 'approved' or v_approval.expires_at <= now()
    or v_approval.decided_at is null or v_approval.proposal_payload is null then
    raise exception 'approved business import not found' using errcode = '42501';
  end if;
  if encode(extensions.digest(convert_to(v_approval.proposal_payload, 'UTF8'), 'sha256'), 'hex') <> v_approval.arguments_sha256 then
    raise exception 'business import digest mismatch' using errcode = '22023';
  end if;
  v_payload := v_approval.proposal_payload::jsonb;
  if jsonb_typeof(v_payload) <> 'object' or jsonb_object_length(v_payload) <> 1
    or not (v_payload ? 'candidates') or jsonb_typeof(v_payload->'candidates') <> 'array'
    or jsonb_array_length(v_payload->'candidates') not between 1 and 10 or v_approval.target_ids <> '[]'::jsonb then
    raise exception 'invalid business import batch' using errcode = '22023';
  end if;

  -- Serialize imports for this owner so concurrent approvals cannot race duplicate checks.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner_id::text, 0));
  for v_candidate in select value from jsonb_array_elements(v_payload->'candidates') loop
    if jsonb_typeof(v_candidate) <> 'object' or jsonb_object_length(v_candidate) <> 8
      or not (v_candidate ? 'companyName') or not (v_candidate ? 'website')
      or not (v_candidate ? 'industry') or not (v_candidate ? 'country')
      or not (v_candidate ? 'location') or not (v_candidate ? 'servicesRequired')
      or not (v_candidate ? 'evidenceSummary') or not (v_candidate ? 'evidenceUrl')
      or jsonb_typeof(v_candidate->'companyName') <> 'string'
      or jsonb_typeof(v_candidate->'industry') <> 'string'
      or jsonb_typeof(v_candidate->'country') <> 'string'
      or jsonb_typeof(v_candidate->'location') <> 'string'
      or jsonb_typeof(v_candidate->'servicesRequired') <> 'array'
      or jsonb_array_length(v_candidate->'servicesRequired') > 8
      or jsonb_typeof(v_candidate->'evidenceSummary') <> 'string'
      or jsonb_typeof(v_candidate->'evidenceUrl') <> 'string'
      or jsonb_typeof(v_candidate->'website') not in ('string', 'null') then
      raise exception 'invalid discovered business fields' using errcode = '22023';
    end if;

    v_company := btrim(v_candidate->>'companyName');
    v_website := nullif(btrim(v_candidate->>'website'), '');
    v_industry := nullif(btrim(v_candidate->>'industry'), '');
    v_country := nullif(btrim(v_candidate->>'country'), '');
    v_location := nullif(btrim(v_candidate->>'location'), '');
    v_evidence := btrim(v_candidate->>'evidenceSummary');
    v_evidence_url := btrim(v_candidate->>'evidenceUrl');
    if length(v_company) not between 2 and 160 or length(coalesce(v_industry, '')) > 120
      or length(coalesce(v_country, '')) > 100 or length(coalesce(v_location, '')) > 160
      or length(v_evidence) not between 10 and 700 then
      raise exception 'discovered business is outside allowed limits' using errcode = '22023';
    end if;
    if v_website is not null and (length(v_website) > 2048 or v_website !~* '^https://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(:[0-9]{1,5})?([/?#][^[:space:]]*)?$') then
      raise exception 'business website must be a public HTTPS URL' using errcode = '22023';
    end if;
    if length(v_evidence_url) > 2048 or v_evidence_url !~* '^https://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(:[0-9]{1,5})?([/?#][^[:space:]]*)?$' then
      raise exception 'evidence source must be a public HTTPS URL' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_candidate->'servicesRequired') as services(value) where jsonb_typeof(value) <> 'string' or length(btrim(value #>> '{}')) not between 2 and 100) then
      raise exception 'invalid business services' using errcode = '22023';
    end if;
    v_services := array(select jsonb_array_elements_text(v_candidate->'servicesRequired'));
    v_host := regexp_replace(lower(substring(v_website from '^https://([^/:?#]+)')), ':[0-9]+$', '');
    if v_host like 'www.%' then v_host := substr(v_host, 5); end if;
    if exists (
      select 1 from public.leads l
      where l.owner_id = v_owner_id and l.deleted_at is null
        and (lower(btrim(l.company_name)) = lower(v_company)
          or (v_host is not null and lower(regexp_replace(regexp_replace(substring(l.website from '^https?://([^/:?#]+)'), '^www\.', ''), ':[0-9]+$', '')) = v_host))
    ) then
      raise exception 'duplicate business detected before import' using errcode = '23505';
    end if;
    insert into public.leads (owner_id, company_name, website, country, location, industry, lead_source, services_required, status, notes)
      values (v_owner_id, v_company, v_website, v_country, v_location, v_industry, 'Lead Discovery', v_services, 'new',
        'Public evidence: ' || v_evidence || E'\nSource: ' || v_evidence_url);
    v_count := v_count + 1;
  end loop;

  update public.ai_approval_requests set status = 'executed'
    where id = v_approval.id and owner_id = v_owner_id and status = 'approved';
  if not found then raise exception 'business approval changed during import' using errcode = '40001'; end if;
  return v_count;
end;
$$;

revoke all on function public.import_approved_lead_discovery_batch(uuid) from public, anon;
grant execute on function public.import_approved_lead_discovery_batch(uuid) to authenticated;
