create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null,
  invoice_number text not null default ('INV-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  status text not null default 'draft' check (status in ('draft', 'sent', 'void')),
  issued_on date not null default current_date,
  due_on date,
  currency_code text not null check (currency_code in ('PKR', 'USD', 'GBP', 'AUD', 'CAD')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_client_owner_fk foreign key (client_id, owner_id)
    references public.clients (id, owner_id) on delete restrict,
  constraint invoices_id_owner_key unique (id, owner_id),
  constraint invoices_owner_number_key unique (owner_id, invoice_number),
  constraint invoices_due_after_issue check (due_on is null or due_on >= issued_on)
);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  invoice_id uuid not null,
  description text not null check (length(btrim(description)) between 2 and 240),
  quantity numeric(10, 2) not null check (quantity > 0),
  unit_amount numeric(12, 2) not null check (unit_amount >= 0),
  line_total numeric(14, 2) generated always as (quantity * unit_amount) stored,
  created_at timestamptz not null default now(),
  constraint invoice_items_invoice_owner_fk foreign key (invoice_id, owner_id)
    references public.invoices (id, owner_id) on delete cascade
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  invoice_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0),
  paid_on date not null default current_date,
  method text not null check (method in ('bank_transfer', 'cash', 'card', 'other')),
  reference text check (reference is null or length(reference) <= 160),
  created_at timestamptz not null default now(),
  constraint payments_invoice_owner_fk foreign key (invoice_id, owner_id)
    references public.invoices (id, owner_id) on delete restrict
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  description text not null check (length(btrim(description)) between 2 and 240),
  category text not null check (category in ('software', 'contractor', 'marketing', 'operations', 'travel', 'other')),
  amount numeric(12, 2) not null check (amount > 0),
  currency_code text not null check (currency_code in ('PKR', 'USD', 'GBP', 'AUD', 'CAD')),
  spent_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_id_owner_key unique (id, owner_id)
);

create index invoices_owner_status_due_idx on public.invoices (owner_id, status, due_on);
create index invoices_owner_client_created_idx on public.invoices (owner_id, client_id, created_at desc);
create index invoice_items_owner_invoice_idx on public.invoice_items (owner_id, invoice_id);
create index payments_owner_invoice_paid_idx on public.payments (owner_id, invoice_id, paid_on desc);
create index expenses_owner_spent_idx on public.expenses (owner_id, spent_on desc);

create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();
create trigger expenses_updated_at before update on public.expenses
  for each row execute function public.set_updated_at();

alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;

create policy "Owner reads own invoices" on public.invoices for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner reads own invoice items" on public.invoice_items for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner reads own payments" on public.payments for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Owner reads own expenses" on public.expenses for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own expenses" on public.expenses for insert to authenticated
  with check ((select auth.uid()) = owner_id);

revoke all on public.invoices, public.invoice_items, public.payments, public.expenses from anon, authenticated;
grant select on public.invoices to authenticated;
grant select, insert on public.expenses to authenticated;
grant select on public.invoice_items, public.payments to authenticated;

create function public.create_invoice_with_item(
  p_client_id uuid,
  p_issued_on date,
  p_due_on date,
  p_currency_code text,
  p_notes text,
  p_item_description text,
  p_quantity numeric,
  p_unit_amount numeric
) returns uuid
language plpgsql
  security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_invoice_id uuid;
begin
  if v_owner_id is null then raise exception 'Authentication required'; end if;
  if p_quantity <= 0 or p_unit_amount < 0 or p_quantity * p_unit_amount <= 0
     or p_quantity > 99999999.99 or p_unit_amount > 9999999999.99
     or p_quantity * p_unit_amount > 999999999999.99 then
    raise exception 'Invoice item must have a positive total';
  end if;
  insert into public.invoices (owner_id, client_id, issued_on, due_on, currency_code, notes)
  values (v_owner_id, p_client_id, p_issued_on, p_due_on, p_currency_code, nullif(btrim(p_notes), ''))
  returning id into v_invoice_id;
  insert into public.invoice_items (owner_id, invoice_id, description, quantity, unit_amount)
  values (v_owner_id, v_invoice_id, p_item_description, p_quantity, p_unit_amount);
  return v_invoice_id;
end;
$$;

create function public.mark_invoice_sent(p_invoice_id uuid) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_total numeric(14, 2);
begin
  if v_owner_id is null then raise exception 'Authentication required'; end if;
  select coalesce(sum(ii.line_total), 0) into v_total
  from public.invoice_items ii where ii.invoice_id = p_invoice_id and ii.owner_id = v_owner_id;
  if v_total <= 0 then raise exception 'Invoice must have a positive total'; end if;
  update public.invoices set status = 'sent'
  where id = p_invoice_id and owner_id = v_owner_id and status = 'draft';
  return found;
end;
$$;

create function public.record_invoice_payment(
  p_invoice_id uuid,
  p_amount numeric,
  p_paid_on date,
  p_method text,
  p_reference text
) returns uuid
language plpgsql
  security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_invoice_status text;
  v_invoice_total numeric(14, 2);
  v_paid_total numeric(14, 2);
  v_payment_id uuid;
begin
  if v_owner_id is null then raise exception 'Authentication required'; end if;
  select i.status into v_invoice_status
  from public.invoices i
  where i.id = p_invoice_id and i.owner_id = v_owner_id
  for update;
  if not found or v_invoice_status <> 'sent' then raise exception 'Invoice is unavailable for payment'; end if;
  select coalesce(sum(ii.line_total), 0) into v_invoice_total
  from public.invoice_items ii where ii.invoice_id = p_invoice_id and ii.owner_id = v_owner_id;
  select coalesce(sum(p.amount), 0) into v_paid_total
  from public.payments p where p.invoice_id = p_invoice_id and p.owner_id = v_owner_id;
  if p_amount <= 0 or p_amount > v_invoice_total - v_paid_total then
    raise exception 'Payment exceeds the remaining invoice balance';
  end if;
  insert into public.payments (owner_id, invoice_id, amount, paid_on, method, reference)
  values (v_owner_id, p_invoice_id, p_amount, p_paid_on, p_method, nullif(btrim(p_reference), ''))
  returning id into v_payment_id;
  return v_payment_id;
end;
$$;

revoke all on function public.create_invoice_with_item(uuid, date, date, text, text, text, numeric, numeric) from public, anon;
revoke all on function public.mark_invoice_sent(uuid) from public, anon;
revoke all on function public.record_invoice_payment(uuid, numeric, date, text, text) from public, anon;
grant execute on function public.create_invoice_with_item(uuid, date, date, text, text, text, numeric, numeric) to authenticated;
grant execute on function public.mark_invoice_sent(uuid) to authenticated;
grant execute on function public.record_invoice_payment(uuid, numeric, date, text, text) to authenticated;
