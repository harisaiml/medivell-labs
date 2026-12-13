create table public.leads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  company_name text not null check (length(btrim(company_name)) between 2 and 160),
  website text,
  linkedin_url text,
  instagram_url text,
  other_social_url text,
  country text,
  location text,
  industry text,
  lead_source text,
  services_required text[] not null default '{}',
  status text not null default 'new' check (status in ('new', 'working', 'qualified', 'converted', 'disqualified')),
  notes text,
  search_document tsvector not null default ''::tsvector,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leads_id_owner_id_key unique (id, owner_id)
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  lead_id uuid not null,
  name text not null check (length(btrim(name)) between 2 and 120),
  email text,
  phone text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contacts_lead_owner_fk foreign key (lead_id, owner_id)
    references public.leads (id, owner_id) on delete cascade
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  lead_id uuid not null,
  title text not null check (length(btrim(title)) between 2 and 160),
  stage text not null default 'new_lead'
    check (stage in ('new_lead', 'qualified', 'contacted', 'interested', 'meeting_booked', 'proposal_sent', 'negotiation', 'won', 'lost')),
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  currency_code text not null default 'PKR' check (currency_code in ('PKR', 'USD', 'GBP', 'AUD', 'CAD')),
  expected_close_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deals_lead_owner_fk foreign key (lead_id, owner_id)
    references public.leads (id, owner_id) on delete cascade
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  lead_id uuid not null,
  kind text not null check (kind in ('call', 'email', 'meeting', 'note')),
  summary text not null check (length(btrim(summary)) between 2 and 1500),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint activities_lead_owner_fk foreign key (lead_id, owner_id)
    references public.leads (id, owner_id) on delete cascade
);

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  lead_id uuid not null,
  due_at timestamptz not null,
  note text not null check (length(btrim(note)) between 2 and 1000),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint follow_ups_lead_owner_fk foreign key (lead_id, owner_id)
    references public.leads (id, owner_id) on delete cascade
);

create index leads_owner_status_created_idx on public.leads (owner_id, status, created_at desc) where deleted_at is null;
create index leads_search_document_idx on public.leads using gin (search_document) where deleted_at is null;
create index leads_owner_company_idx on public.leads (owner_id, lower(company_name)) where deleted_at is null;
create unique index contacts_owner_email_idx on public.contacts (owner_id, lower(email)) where email is not null;
create unique index contacts_primary_per_lead_idx on public.contacts (owner_id, lead_id) where is_primary;
create index contacts_owner_lead_idx on public.contacts (owner_id, lead_id);
create index deals_owner_stage_created_idx on public.deals (owner_id, stage, created_at desc);
create index deals_owner_lead_idx on public.deals (owner_id, lead_id);
create index activities_owner_lead_time_idx on public.activities (owner_id, lead_id, occurred_at desc);
create index follow_ups_owner_due_idx on public.follow_ups (owner_id, due_at) where completed_at is null;

create function public.set_crm_lead_search_document()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_document := pg_catalog.to_tsvector(
    'simple'::pg_catalog.regconfig,
    coalesce(new.company_name, '') || ' ' || coalesce(new.country, '') || ' ' || coalesce(new.location, '') || ' ' ||
    coalesce(new.industry, '') || ' ' || coalesce(new.lead_source, '') || ' ' ||
    coalesce(pg_catalog.array_to_string(new.services_required, ' '), '') || ' ' || coalesce(new.notes, '')
  );
  return new;
end;
$$;

revoke all on function public.set_crm_lead_search_document() from public, anon, authenticated;

create trigger leads_search_document before insert or update on public.leads
  for each row execute function public.set_crm_lead_search_document();

create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();
create trigger contacts_updated_at before update on public.contacts
  for each row execute function public.set_updated_at();
create trigger deals_updated_at before update on public.deals
  for each row execute function public.set_updated_at();
create trigger follow_ups_updated_at before update on public.follow_ups
  for each row execute function public.set_updated_at();

alter table public.leads enable row level security;
alter table public.contacts enable row level security;
alter table public.deals enable row level security;
alter table public.activities enable row level security;
alter table public.follow_ups enable row level security;

create policy "Owner reads own leads" on public.leads for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own leads" on public.leads for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own leads" on public.leads for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Owner reads own contacts" on public.contacts for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own contacts" on public.contacts for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own contacts" on public.contacts for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Owner reads own deals" on public.deals for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own deals" on public.deals for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own deals" on public.deals for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Owner reads own activities" on public.activities for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own activities" on public.activities for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Owner reads own follow-ups" on public.follow_ups for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own follow-ups" on public.follow_ups for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own follow-ups" on public.follow_ups for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

revoke all on public.leads, public.contacts, public.deals, public.activities, public.follow_ups from anon, authenticated;
grant select, insert, update on public.leads, public.contacts, public.deals to authenticated;
grant select, insert on public.activities to authenticated;
grant select, insert, update on public.follow_ups to authenticated;

create function public.create_crm_lead(
  p_company_name text,
  p_contact_name text,
  p_contact_email text,
  p_contact_phone text,
  p_website text,
  p_linkedin_url text,
  p_instagram_url text,
  p_other_social_url text,
  p_country text,
  p_location text,
  p_industry text,
  p_lead_source text,
  p_services_required text[],
  p_status text,
  p_notes text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_lead_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.leads (
    owner_id, company_name, website, linkedin_url, instagram_url, other_social_url,
    country, location, industry, lead_source, services_required, status, notes
  ) values (
    (select auth.uid()), p_company_name, p_website, p_linkedin_url, p_instagram_url, p_other_social_url,
    p_country, p_location, p_industry, p_lead_source, coalesce(p_services_required, '{}'), p_status, p_notes
  ) returning id into new_lead_id;

  insert into public.contacts (owner_id, lead_id, name, email, phone, is_primary)
  values ((select auth.uid()), new_lead_id, p_contact_name, nullif(lower(btrim(p_contact_email)), ''), p_contact_phone, true);

  return new_lead_id;
end;
$$;

create function public.update_crm_lead(
  p_lead_id uuid,
  p_company_name text,
  p_contact_name text,
  p_contact_email text,
  p_contact_phone text,
  p_website text,
  p_linkedin_url text,
  p_instagram_url text,
  p_other_social_url text,
  p_country text,
  p_location text,
  p_industry text,
  p_lead_source text,
  p_services_required text[],
  p_status text,
  p_notes text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner uuid := (select auth.uid());
begin
  if owner is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.leads set
    company_name = p_company_name, website = p_website, linkedin_url = p_linkedin_url,
    instagram_url = p_instagram_url, other_social_url = p_other_social_url,
    country = p_country, location = p_location, industry = p_industry,
    lead_source = p_lead_source, services_required = coalesce(p_services_required, '{}'),
    status = p_status, notes = p_notes
  where id = p_lead_id and owner_id = owner and deleted_at is null;

  if not found then
    raise exception 'Lead not found' using errcode = 'P0002';
  end if;

  update public.contacts set
    name = p_contact_name, email = nullif(lower(btrim(p_contact_email)), ''), phone = p_contact_phone
  where lead_id = p_lead_id and owner_id = owner and is_primary;

  if not found then
    insert into public.contacts (owner_id, lead_id, name, email, phone, is_primary)
    values (owner, p_lead_id, p_contact_name, nullif(lower(btrim(p_contact_email)), ''), p_contact_phone, true);
  end if;
end;
$$;

revoke all on function public.create_crm_lead(text, text, text, text, text, text, text, text, text, text, text, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.create_crm_lead(text, text, text, text, text, text, text, text, text, text, text, text, text[], text, text) to authenticated;
revoke all on function public.update_crm_lead(uuid, text, text, text, text, text, text, text, text, text, text, text, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.update_crm_lead(uuid, text, text, text, text, text, text, text, text, text, text, text, text, text[], text, text) to authenticated;
