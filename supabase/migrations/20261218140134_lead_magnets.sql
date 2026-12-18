create table public.lead_magnets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 140),
  description text check (description is null or length(description) <= 2000),
  original_filename text not null check (length(original_filename) between 1 and 255),
  file_format text not null check (file_format in (
    'pdf', 'doc', 'docx', 'odt', 'rtf', 'txt', 'md', 'csv', 'xls', 'xlsx', 'ods',
    'ppt', 'pptx', 'odp', 'json', 'xml', 'yaml', 'yml', 'html', 'htm',
    'jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp'
  )),
  content_type text not null check (content_type in (
    'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.oasis.opendocument.text', 'application/rtf', 'text/plain', 'text/markdown', 'text/csv',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.oasis.opendocument.spreadsheet', 'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.oasis.opendocument.presentation', 'application/json', 'application/xml', 'application/yaml',
    'text/html', 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif', 'image/bmp'
  )),
  storage_path text not null unique check (length(storage_path) <= 700),
  size_bytes integer not null check (size_bytes between 1 and 20000000),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  constraint lead_magnets_id_owner_key unique (id, owner_id)
);

create index lead_magnets_owner_created_idx on public.lead_magnets (owner_id, created_at desc);

alter table public.lead_magnets enable row level security;

create policy "Owner reads own lead magnets" on public.lead_magnets for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own lead magnets" on public.lead_magnets for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner deletes own lead magnets" on public.lead_magnets for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.lead_magnets from anon, authenticated;
grant select, insert, delete on public.lead_magnets to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-lead-magnets',
  'agency-lead-magnets',
  false,
  20000000,
  array[
    'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.oasis.opendocument.text', 'application/rtf', 'text/plain', 'text/markdown', 'text/csv',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.oasis.opendocument.spreadsheet', 'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.oasis.opendocument.presentation', 'application/json', 'application/xml', 'application/yaml',
    'text/html', 'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif', 'image/bmp'
  ]
);

create policy "Owner reads own lead magnet files" on storage.objects for select to authenticated
  using (
    bucket_id = 'agency-lead-magnets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owner uploads own lead magnet files" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'agency-lead-magnets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owner deletes own lead magnet files" on storage.objects for delete to authenticated
  using (
    bucket_id = 'agency-lead-magnets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
