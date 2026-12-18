create table public.website_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 120),
  url text not null check (length(url) between 1 and 2048 and url ~* '^https?://'),
  page_type text not null check (page_type in ('website', 'landing_page')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  campaign text check (campaign is null or length(btrim(campaign)) <= 100),
  notes text check (notes is null or length(notes) <= 2000),
  last_reviewed_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint website_pages_id_owner_id_key unique (id, owner_id)
);

create index website_pages_owner_status_type_updated_idx
  on public.website_pages (owner_id, status, page_type, updated_at desc);

create trigger website_pages_updated_at before update on public.website_pages
  for each row execute function public.set_updated_at();

alter table public.website_pages enable row level security;

create policy "Owner reads own website pages" on public.website_pages for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own website pages" on public.website_pages for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own website pages" on public.website_pages for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

revoke all on public.website_pages from anon, authenticated;
grant select, insert, update on public.website_pages to authenticated;
