import Link from "next/link";
import type { ExecutiveDashboardData } from "../domain";

function amount(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

function dateValue(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, { dateStyle: "medium", timeZone: "UTC" });
}

function monthValue(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

function localDateTime(value: string, timezone: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: timezone });
}

function CurrencyTotals({ rows, empty }: { rows: Array<{ currencyCode: string; count: number; amount: number }>; empty: string }) {
  if (!rows.length) return <span className="executive-metric-empty">{empty}</span>;
  return <ul className="executive-currency-list">{rows.map((row) => <li key={row.currencyCode}><span>{row.currencyCode}</span><strong>{amount(row.amount, row.currencyCode)}</strong></li>)}</ul>;
}

function MetricCard({ title, value, href, children }: { title: string; value: string | number; href: string; children?: React.ReactNode }) {
  return <Link className="executive-metric-card" href={href}><span>{title}</span><strong className="executive-metric-value">{value}</strong>{children}</Link>;
}

export function ExecutiveDashboard({ dashboard, error }: { dashboard: ExecutiveDashboardData | null; error: string | null }) {
  return <section className="executive-dashboard" aria-labelledby="executive-dashboard-title">
    {error || !dashboard ? <>
      <header className="executive-hero"><div className="executive-hero-copy"><p className="eyebrow">OWNER OVERVIEW · MEDIVELL LABS</p><h1 id="executive-dashboard-title">Your next move,<br /><em>in view.</em></h1><p>Keep sales, delivery, and cash flow moving from one private workspace.</p></div></header>
      <p className="executive-dashboard-error" role="alert">{error ?? "The workspace overview is not available."}</p>
    </> : <>
      <header className="executive-hero">
        <div className="executive-hero-copy"><p className="eyebrow">OWNER OVERVIEW · MEDIVELL LABS</p><h1 id="executive-dashboard-title">Your next move,<br /><em>in view.</em></h1><p>A clear view of the work ahead, the clients in play, and the money moving through your agency.</p><p className="executive-date">{dateValue(dashboard.businessDate)}<span>· {dashboard.timezone}</span></p></div>
        <aside className="executive-hero-aside" aria-label="Agency snapshot">
          <div className="hero-sticker"><span>LEADS IN PLAY</span><strong>{dashboard.activeLeadCount}</strong><small>new, working, qualified</small></div>
          <div className="hero-sticker hero-sticker-projects"><span>IN DELIVERY</span><strong>{dashboard.activeProjectCount}</strong><small>active projects</small></div>
        </aside>
      </header>
      <div className="executive-metrics" aria-label="Agency summary">
        <MetricCard title="Active leads" value={dashboard.activeLeadCount} href="/crm"><span className="executive-metric-note">New, working, and qualified</span></MetricCard>
        <MetricCard title="Open opportunities" value={dashboard.opportunities.reduce((sum, item) => sum + item.count, 0)} href="/crm"><CurrencyTotals rows={dashboard.opportunities} empty="No open opportunities" /></MetricCard>
        <MetricCard title="Payments this month" value={dashboard.monthlyRevenue.reduce((sum, item) => sum + item.count, 0)} href="/finance"><span className="executive-metric-note">{monthValue(dashboard.monthStart)}</span><CurrencyTotals rows={dashboard.monthlyRevenue} empty="No payments recorded" /></MetricCard>
        <MetricCard title="Outstanding invoices" value={dashboard.outstandingInvoices.reduce((sum, item) => sum + item.count, 0)} href="/finance"><CurrencyTotals rows={dashboard.outstandingInvoices} empty="No unpaid sent invoices" /></MetricCard>
        <MetricCard title="Active projects" value={dashboard.activeProjectCount} href="/projects"><span className="executive-metric-note">Currently in delivery</span></MetricCard>
      </div>
      {dashboard.attentionTaskCount > 0 && <p className="executive-attention" role="status">{dashboard.attentionTaskCount} blocked or overdue task{dashboard.attentionTaskCount === 1 ? "" : "s"} need attention.</p>}
      <div className="executive-work-panels">
        <section className="panel" aria-labelledby="executive-attention-title"><div className="panel-heading"><div><h2 id="executive-attention-title">Work needing attention</h2><p>Blocked or overdue tasks in open projects.</p></div><Link href="/projects">View projects</Link></div>
          {!dashboard.overdueTasks.length ? <div className="executive-empty">No blocked or overdue tasks.</div> : <ul className="executive-work-list">{dashboard.overdueTasks.map((task) => <li key={task.taskId}><Link href={`/projects/${task.projectId}`}><strong>{task.taskTitle}</strong><span>{task.projectName}</span></Link><span className={`executive-priority priority-${task.priority}`}>{task.priority.replace(/^./, (char) => char.toUpperCase())}</span><time>{task.dueOn ? `Due ${dateValue(task.dueOn)}` : "Blocked"}</time></li>)}</ul>}
        </section>
        <section className="panel" aria-labelledby="executive-today-title"><div className="panel-heading"><div><h2 id="executive-today-title">Today’s tasks</h2><p>Due {dateValue(dashboard.businessDate)} · {dashboard.timezone}</p></div><Link href="/projects">View tasks</Link></div>
          {!dashboard.todayTasks.length ? <div className="executive-empty">No tasks due today.</div> : <ul className="executive-work-list">{dashboard.todayTasks.map((task) => <li key={task.taskId}><Link href={`/projects/${task.projectId}`}><strong>{task.taskTitle}</strong><span>{task.projectName}</span></Link><span className={`executive-priority priority-${task.priority}`}>{task.priority.replace(/^./, (char) => char.toUpperCase())}</span></li>)}</ul>}
        </section>
        <section className="panel" aria-labelledby="executive-followups-title"><div className="panel-heading"><div><h2 id="executive-followups-title">Follow-ups</h2><p>{dashboard.followUpCount} overdue or due today · {dashboard.timezone}</p></div><Link href="/crm">Open CRM</Link></div>
          {!dashboard.dueFollowUps.length ? <div className="executive-empty">No follow-ups due today.</div> : <ul className="executive-work-list">{dashboard.dueFollowUps.map((item) => <li key={item.followUpId}><Link href="/crm"><strong>{item.companyName}</strong><span>Sales follow-up</span></Link><time>{localDateTime(item.dueAt, dashboard.timezone)}</time></li>)}</ul>}
        </section>
      </div>
      <p className="executive-currency-note">Revenue, opportunity values, and invoice balances are shown separately by currency. No currency conversion is applied.</p>
    </>}
  </section>;
}
