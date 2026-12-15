-- Keeps the monthly revenue query efficient for owner/date filtered payments.
create index payments_owner_paid_date_invoice_idx
  on public.payments (owner_id, paid_on, invoice_id);

create function public.get_executive_dashboard()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_timezone text;
  v_business_date date;
  v_month_start date;
  v_next_month date;
  v_next_day_start timestamptz;
  v_opportunities jsonb;
  v_monthly_revenue jsonb;
  v_outstanding jsonb;
  v_overdue_tasks jsonb;
  v_today_tasks jsonb;
  v_follow_ups jsonb;
  v_attention_task_count integer;
  v_follow_up_count integer;
begin
  if v_owner_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select p.timezone into v_timezone
  from public.profiles p
  where p.id = v_owner_id;
  if v_timezone is null or not exists (
    select 1 from pg_catalog.pg_timezone_names z where z.name = v_timezone
  ) then
    v_timezone := 'UTC';
  end if;

  v_business_date := (now() at time zone v_timezone)::date;
  v_month_start := pg_catalog.date_trunc('month', v_business_date::timestamp)::date;
  v_next_month := (v_month_start + interval '1 month')::date;
  v_next_day_start := (v_business_date + 1)::timestamp at time zone v_timezone;

  select coalesce(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'currencyCode', x.currency_code,
      'count', x.deal_count,
      'amount', x.amount
    ) order by x.currency_code), '[]'::jsonb
  ) into v_opportunities
  from (
    select d.currency_code, count(*)::integer as deal_count, sum(d.amount) as amount
    from public.deals d
    join public.leads l on l.id = d.lead_id and l.owner_id = d.owner_id
    where d.owner_id = v_owner_id and d.stage not in ('won', 'lost') and l.deleted_at is null
    group by d.currency_code
  ) x;

  select coalesce(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'currencyCode', x.currency_code,
      'count', x.payment_count,
      'amount', x.amount
    ) order by x.currency_code), '[]'::jsonb
  ) into v_monthly_revenue
  from (
    select i.currency_code, count(*)::integer as payment_count, sum(p.amount) as amount
    from public.payments p
    join public.invoices i on i.id = p.invoice_id and i.owner_id = p.owner_id
    where p.owner_id = v_owner_id and p.paid_on >= v_month_start and p.paid_on < v_next_month
    group by i.currency_code
  ) x;

  with invoice_totals as (
    select i.id, i.currency_code, coalesce(sum(ii.line_total), 0) as total
    from public.invoices i
    left join public.invoice_items ii on ii.invoice_id = i.id and ii.owner_id = i.owner_id
    where i.owner_id = v_owner_id and i.status = 'sent'
    group by i.id, i.currency_code
  ), payment_totals as (
    select p.invoice_id, sum(p.amount) as total
    from public.payments p
    where p.owner_id = v_owner_id
    group by p.invoice_id
  ), balances as (
    select it.currency_code, greatest(it.total - coalesce(pt.total, 0), 0) as balance
    from invoice_totals it
    left join payment_totals pt on pt.invoice_id = it.id
  )
  select coalesce(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'currencyCode', x.currency_code,
      'count', x.invoice_count,
      'amount', x.amount
    ) order by x.currency_code), '[]'::jsonb
  ) into v_outstanding
  from (
    select b.currency_code, count(*)::integer as invoice_count, sum(b.balance) as amount
    from balances b
    where b.balance > 0
    group by b.currency_code
  ) x;

  select count(*)::integer into v_attention_task_count
  from public.tasks t
  join public.projects p on p.id = t.project_id and p.owner_id = t.owner_id
  where t.owner_id = v_owner_id
    and t.status <> 'done'
    and (t.status = 'blocked' or t.due_on < v_business_date)
    and p.status in ('planning', 'active', 'on_hold');

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'taskId', q.id, 'taskTitle', q.title, 'status', q.status, 'priority', q.priority,
    'dueOn', q.due_on, 'projectId', q.project_id, 'projectName', q.project_name
  ) order by q.priority_rank, q.due_on nulls last, q.title), '[]'::jsonb)
  into v_overdue_tasks
  from (
    select t.id, t.title, t.status, t.priority, t.due_on, t.project_id, p.name as project_name,
      case t.priority when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end as priority_rank
    from public.tasks t
    join public.projects p on p.id = t.project_id and p.owner_id = t.owner_id
    where t.owner_id = v_owner_id
      and t.status <> 'done'
      and (t.status = 'blocked' or t.due_on < v_business_date)
      and p.status in ('planning', 'active', 'on_hold')
    order by priority_rank, t.due_on nulls last, t.title
    limit 8
  ) q;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'taskId', q.id, 'taskTitle', q.title, 'priority', q.priority,
    'dueOn', q.due_on, 'projectId', q.project_id, 'projectName', q.project_name
  ) order by q.priority_rank, q.title), '[]'::jsonb)
  into v_today_tasks
  from (
    select t.id, t.title, t.priority, t.due_on, t.project_id, p.name as project_name,
      case t.priority when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end as priority_rank
    from public.tasks t
    join public.projects p on p.id = t.project_id and p.owner_id = t.owner_id
    where t.owner_id = v_owner_id and t.status <> 'done'
      and t.due_on = v_business_date and p.status = 'active'
    order by priority_rank, t.title
    limit 8
  ) q;

  select count(*)::integer into v_follow_up_count
  from public.follow_ups f
  join public.leads l on l.id = f.lead_id and l.owner_id = f.owner_id
  where f.owner_id = v_owner_id and f.completed_at is null
    and f.due_at < v_next_day_start and l.deleted_at is null;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'followUpId', q.id, 'leadId', q.lead_id, 'companyName', q.company_name, 'dueAt', q.due_at
  ) order by q.due_at), '[]'::jsonb)
  into v_follow_ups
  from (
    select f.id, f.lead_id, l.company_name, f.due_at
    from public.follow_ups f
    join public.leads l on l.id = f.lead_id and l.owner_id = f.owner_id
    where f.owner_id = v_owner_id and f.completed_at is null
      and f.due_at < v_next_day_start and l.deleted_at is null
    order by f.due_at
    limit 8
  ) q;

  return pg_catalog.jsonb_build_object(
    'timezone', v_timezone,
    'businessDate', v_business_date,
    'monthStart', v_month_start,
    'activeLeadCount', (
      select count(*)::integer from public.leads l
      where l.owner_id = v_owner_id and l.deleted_at is null and l.status in ('new', 'working', 'qualified')
    ),
    'opportunities', v_opportunities,
    'monthlyRevenue', v_monthly_revenue,
    'outstandingInvoices', v_outstanding,
    'activeProjectCount', (
      select count(*)::integer from public.projects p
      where p.owner_id = v_owner_id and p.status = 'active'
    ),
    'attentionTaskCount', v_attention_task_count,
    'overdueTasks', v_overdue_tasks,
    'todayTasks', v_today_tasks,
    'followUpCount', v_follow_up_count,
    'dueFollowUps', v_follow_ups
  );
end;
$$;

revoke all on function public.get_executive_dashboard() from public, anon, authenticated;
grant execute on function public.get_executive_dashboard() to authenticated;
