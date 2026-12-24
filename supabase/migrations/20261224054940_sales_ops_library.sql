create table public.sales_ops_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 140),
  type text not null check (type in ('Contract', 'VSL', 'Loom video', 'Drive link', 'Other')),
  notes text check (notes is null or length(notes) <= 2000),
  url text check (url is null or length(url) <= 2048),
  storage_path text unique,
  original_filename text,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  check ((url is not null and storage_path is null and original_filename is null)
      or (url is null and storage_path is not null and original_filename is not null))
);
create table public.sales_ops_labels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  unique (id, owner_id)
);
create unique index sales_ops_label_name_idx on public.sales_ops_labels(owner_id, lower(name));
create table public.sales_ops_entry_labels (
  entry_id uuid not null,
  label_id uuid not null,
  owner_id uuid not null,
  primary key (entry_id, label_id),
  foreign key (entry_id, owner_id) references public.sales_ops_entries(id, owner_id) on delete cascade,
  foreign key (label_id, owner_id) references public.sales_ops_labels(id, owner_id) on delete cascade
);
create index sales_ops_entries_owner_idx on public.sales_ops_entries(owner_id, created_at desc);
alter table public.sales_ops_entries enable row level security;
alter table public.sales_ops_labels enable row level security;
alter table public.sales_ops_entry_labels enable row level security;
create policy "Owner manages sales entries" on public.sales_ops_entries for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owner manages sales labels" on public.sales_ops_labels for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owner manages sales entry labels" on public.sales_ops_entry_labels for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
revoke all on public.sales_ops_entries, public.sales_ops_labels, public.sales_ops_entry_labels from anon, authenticated;
grant select, insert, update, delete on public.sales_ops_entries, public.sales_ops_labels, public.sales_ops_entry_labels to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('agency-sales-ops', 'agency-sales-ops', false, 20000000);
create policy "Owner manages sales files" on storage.objects for all to authenticated
  using (bucket_id = 'agency-sales-ops' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'agency-sales-ops' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.save_sales_ops_entry(
  p_id uuid, p_title text, p_type text, p_notes text, p_url text,
  p_storage_path text, p_filename text, p_label_ids uuid[], p_update boolean
) returns void language plpgsql security invoker set search_path = public as $$
declare v_owner uuid := auth.uid();
begin
  if v_owner is null then raise exception 'Sign in required'; end if;
  if p_update then
    update public.sales_ops_entries set title = p_title, type = p_type, notes = p_notes, url = p_url
      where id = p_id and owner_id = v_owner;
    if not found then raise exception 'Entry not found'; end if;
  else
    insert into public.sales_ops_entries(id, owner_id, title, type, notes, url, storage_path, original_filename)
      values (p_id, v_owner, p_title, p_type, p_notes, p_url, p_storage_path, p_filename);
  end if;
  delete from public.sales_ops_entry_labels where entry_id = p_id and owner_id = v_owner;
  insert into public.sales_ops_entry_labels(entry_id, label_id, owner_id)
    select p_id, label_id, v_owner from unnest(p_label_ids) as label_id;
end;
$$;
revoke all on function public.save_sales_ops_entry(uuid,text,text,text,text,text,text,uuid[],boolean) from public;
grant execute on function public.save_sales_ops_entry(uuid,text,text,text,text,text,text,uuid[],boolean) to authenticated;
