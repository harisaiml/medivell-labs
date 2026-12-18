import Link from "next/link";
import { formatMinorCurrency, pipelineStageLabels } from "../domain";
import type { loadBusinessAnalytics } from "../queries";

type Props = Awaited<ReturnType<typeof loadBusinessAnalytics>>;

function monthLabel(value: string) {
  return new Date(`${value}-01T12:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

export function BusinessAnalytics({ report, error }: Props) {
  return <section className="business-analytics" aria-labelledby="business-analytics-title">
    <header className="client-page-heading">
      <div><p className="client-eyebrow">MEDIVELL LABS · BUSINESS REPORTS</p><h1 id="business-analytics-title">Business analytics</h1><p>Recorded cash movement and the current sales pipeline, grouped by currency.</p></div>
      <Link className="crm-button secondary" href="/analytics">AI usage reports <span aria-hidden="true">↗</span></Link>
    </header>
    {error || !report ? <p className="client-error" role="alert">{error ?? "Business analytics are unavailable."}</p> : <>
      <p className="business-analytics-period">12 calendar months · {monthLabel(report.period.months[0])} – {monthLabel(report.period.months[11])} · current month through {report.period.currentDate} ({report.period.timezone})</p>
      <div className="client-metrics business-analytics-metrics" aria-label="12 month cash summary">
        <article><span>Payments recorded</span><strong>{report.totals.length ? report.totals.map((row) => formatMinorCurrency(BigInt(row.paidMinor), row.currencyCode)).join(" · ") : "—"}</strong><small>By payment date · {report.period.timezone}</small></article>
        <article><span>Expenses recorded</span><strong>{report.totals.length ? report.totals.map((row) => formatMinorCurrency(BigInt(row.expenseMinor), row.currencyCode)).join(" · ") : "—"}</strong><small>By expense date · {report.period.timezone}</small></article>
        <article><span>Deals in pipeline</span><strong>{report.pipeline.filter((row) => row.stage !== "won" && row.stage !== "lost").reduce((count, row) => count + row.count, 0).toLocaleString()}</strong><small>Current open stages</small></article>
      </div>

      <section className="client-panel business-analytics-panel" aria-labelledby="pipeline-report-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">SALES</p><h2 id="pipeline-report-title">Current pipeline by stage</h2></div><Link href="/crm">Open Sales CRM</Link></div>
        {!report.pipeline.length ? <div className="client-empty">No deals recorded yet.</div> : <div className="crm-table-scroll"><table className="crm-table"><caption>Deal counts and values by their current stage and currency. Closed deals remain shown in the won or lost stage.</caption><thead><tr><th scope="col">Stage</th><th scope="col">Currency</th><th scope="col">Deals</th><th scope="col">Deal value</th></tr></thead><tbody>{report.pipeline.map((row) => <tr key={`${row.stage}:${row.currencyCode}`}><td>{pipelineStageLabels[row.stage]}</td><td>{row.currencyCode}</td><td>{row.count.toLocaleString()}</td><td><strong>{formatMinorCurrency(BigInt(row.amountMinor), row.currencyCode)}</strong></td></tr>)}</tbody></table></div>}
      </section>

      <section className="client-panel business-analytics-panel" aria-labelledby="cash-report-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">CASH MOVEMENT</p><h2 id="cash-report-title">Payments and expenses by month</h2></div><Link href="/finance">Open Finance</Link></div>
        {!report.monthly.length ? <div className="client-empty">No payments or expenses recorded in this period.</div> : <div className="crm-table-scroll"><table className="crm-table"><caption>Manual payments recorded by payment date and expenses recorded by expense date. Amounts remain separate by currency and are not a profit calculation.</caption><thead><tr><th scope="col">Month</th><th scope="col">Currency</th><th scope="col">Payments recorded</th><th scope="col">Expenses recorded</th></tr></thead><tbody>{report.monthly.map((row) => <tr key={`${row.month}:${row.currencyCode}`}><td>{monthLabel(row.month)}</td><td>{row.currencyCode}</td><td>{formatMinorCurrency(BigInt(row.paidMinor), row.currencyCode)}</td><td>{formatMinorCurrency(BigInt(row.expenseMinor), row.currencyCode)}</td></tr>)}</tbody></table></div>}
      </section>
      <p className="business-analytics-note">Payment and expense totals use their recorded dates. Deal stage values show the current snapshot; stage history and currency conversion are not available in this report.</p>
    </>}
  </section>;
}
