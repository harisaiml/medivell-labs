alter table public.deals
  add constraint deals_id_owner_id_key unique (id, owner_id);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  lead_id uuid not null,
  deal_id uuid not null,
  company_name text not null check (length(btrim(company_name)) between 2 and 160),
  primary_contact_name text not null check (length(btrim(primary_contact_name)) between 2 and 120),
  primary_contact_email text,
  primary_contact_phone text,
  website text,
  started_on date not null default current_date,
  status text not null default 'onboarding'
    check (status in ('onboarding', 'active', 'paused', 'completed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clients_lead_owner_fk foreign key (lead_id, owner_id)
    references public.leads (id, owner_id) on delete restrict,
  constraint clients_deal_owner_fk foreign key (deal_id, owner_id)
    references public.deals (id, owner_id) on delete restrict,
  constraint clients_id_owner_id_key unique (id, owner_id),
  constraint clients_one_per_lead unique (lead_id, owner_id)
);

create table public.client_onboarding_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null,
  item_key text not null check (length(item_key) between 2 and 60),
  title text not null check (length(btrim(title)) between 2 and 160),
  position smallint not null check (position between 1 and 20),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint client_onboarding_items_client_owner_fk foreign key (client_id, owner_id)
    references public.clients (id, owner_id) on delete cascade,
  constraint client_onboarding_items_client_key_unique unique (client_id, item_key),
  constraint client_onboarding_items_client_position_unique unique (client_id, position)
);

create index clients_owner_status_created_idx on public.clients (owner_id, status, created_at desc);
create index client_onboarding_items_owner_client_position_idx on public.client_onboarding_items (owner_id, client_id, position);

create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

create function public.validate_client_conversion()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  lead_company text;
  lead_website text;
  primary_name text;
  primary_email text;
  primary_phone text;
begin
  if (select auth.uid()) is null or new.owner_id <> (select auth.uid()) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select l.company_name, l.website, c.name, c.email, c.phone
  into lead_company, lead_website, primary_name, primary_email, primary_phone
  from public.deals d
  join public.leads l on l.id = d.lead_id and l.owner_id = d.owner_id
  left join public.contacts c on c.lead_id = l.id and c.owner_id = l.owner_id and c.is_primary
  where d.id = new.deal_id and d.owner_id = new.owner_id and d.lead_id = new.lead_id
    and d.stage = 'won' and l.deleted_at is null and l.status <> 'disqualified'
  for share of d, l;

  if not found or primary_name is null then
    raise exception 'A won deal for an active lead is required' using errcode = '23514';
  end if;
  new.company_name := lead_company;
  new.website := lead_website;
  new.primary_contact_name := primary_name;
  new.primary_contact_email := primary_email;
  new.primary_contact_phone := primary_phone;
  return new;
end;
$$;

create trigger clients_validate_conversion before insert on public.clients
  for each row execute function public.validate_client_conversion();

create function public.seed_client_onboarding()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or new.owner_id <> (select auth.uid()) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  insert into public.client_onboarding_items (owner_id, client_id, item_key, title, position)
  values
    (new.owner_id, new.id, 'kickoff', 'Schedule the kickoff meeting', 1),
    (new.owner_id, new.id, 'agreement', 'Prepare and sign the agreement', 2),
    (new.owner_id, new.id, 'access', 'Collect required account access', 3),
    (new.owner_id, new.id, 'goals', 'Confirm goals and success measures', 4),
    (new.owner_id, new.id, 'assets', 'Collect brand and project assets', 5),
    (new.owner_id, new.id, 'delivery', 'Create the initial delivery plan', 6);

  update public.leads set status = 'converted'
  where id = new.lead_id and owner_id = new.owner_id and deleted_at is null;
  return new;
end;
$$;

create trigger clients_seed_onboarding after insert on public.clients
  for each row execute function public.seed_client_onboarding();

alter table public.clients enable row level security;
alter table public.client_onboarding_items enable row level security;

create policy "Owner reads own clients" on public.clients for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates clients from won deals" on public.clients for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own clients" on public.clients for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owner reads own client onboarding" on public.client_onboarding_items for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner updates own client onboarding" on public.client_onboarding_items for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

revoke all on public.clients, public.client_onboarding_items from anon, authenticated;
grant select, insert on public.clients to authenticated;
grant update (status, notes) on public.clients to authenticated;
grant select on public.client_onboarding_items to authenticated;
grant update (completed_at) on public.client_onboarding_items to authenticated;

revoke all on function public.validate_client_conversion() from public, anon, authenticated;
revoke all on function public.seed_client_onboarding() from public, anon, authenticated;
