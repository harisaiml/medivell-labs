create table public.workflow_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null default '' check (length(body) <= 5000),
  color text not null default 'lime' check (color in ('lime', 'violet', 'blue', 'pink', 'amber', 'neutral')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workflow_notes_id_owner_key unique (id, owner_id)
);

create table public.workflow_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 140),
  platform text not null check (platform in ('n8n', 'make', 'zapier', 'other')),
  description text check (description is null or length(description) <= 2000),
  original_filename text not null check (length(original_filename) between 1 and 255),
  file_format text not null check (file_format in ('json', 'yaml', 'yml', 'md', 'txt')),
  content_type text not null check (content_type in ('application/json', 'application/yaml', 'text/yaml', 'application/x-yaml', 'text/x-yaml', 'text/markdown', 'text/plain')),
  storage_path text not null unique check (length(storage_path) <= 700),
  size_bytes integer not null check (size_bytes between 1 and 2000000),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  constraint workflow_assets_id_owner_key unique (id, owner_id)
);

create index workflow_notes_owner_updated_idx on public.workflow_notes (owner_id, updated_at desc);
create index workflow_assets_owner_created_idx on public.workflow_assets (owner_id, created_at desc);

create trigger workflow_notes_updated_at before update on public.workflow_notes
  for each row execute function public.set_updated_at();

alter table public.workflow_notes enable row level security;
alter table public.workflow_assets enable row level security;

create policy "Owner reads own workflow notes" on public.workflow_notes for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own workflow notes" on public.workflow_notes for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own workflow notes" on public.workflow_notes for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owner deletes own workflow notes" on public.workflow_notes for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Owner reads own workflow assets" on public.workflow_assets for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own workflow assets" on public.workflow_assets for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner deletes own workflow assets" on public.workflow_assets for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.workflow_notes, public.workflow_assets from anon, authenticated;
grant select, insert, update, delete on public.workflow_notes to authenticated;
grant select, insert, delete on public.workflow_assets to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-workflow-library',
  'agency-workflow-library',
  false,
  2000000,
  array['application/json', 'application/yaml', 'text/yaml', 'application/x-yaml', 'text/x-yaml', 'text/markdown', 'text/plain']
);

create policy "Owner reads own workflow library files" on storage.objects for select to authenticated
  using (
    bucket_id = 'agency-workflow-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owner uploads own workflow library files" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'agency-workflow-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owner deletes own workflow library files" on storage.objects for delete to authenticated
  using (
    bucket_id = 'agency-workflow-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
