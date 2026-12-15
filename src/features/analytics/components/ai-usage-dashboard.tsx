import type { AiUsageDashboardData } from "../domain";

function usd(value: number | null) {
  if (value === null) return "No limit";
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 4 }).format(value);
}
function integer(value: number) { return new Intl.NumberFormat().format(value); }
function dateLabel(value: string) { return new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }); }
function timestamp(value: string | null) { return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) : "—"; }

function BudgetMetric({ title, spent, reserved, limit, tokens }: { title: string; spent: number; reserved: number; limit: number | null; tokens: number }) {
  const committed = spent + reserved;
  const percentage = limit && limit > 0 ? Math.min(100, committed / limit * 100) : 0;
  return <article className="ai-usage-metric"><span>{title}</span><strong>{usd(spent)}</strong><small>Estimated usage · {integer(tokens)} tokens</small>
    <div className="ai-usage-budget-line"><span>Reserved {usd(reserved)}</span><span>Limit {usd(limit)}</span></div>
    {limit !== null && <div className="ai-usage-progress" role="progressbar" aria-label={`${title} budget used or reserved`} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(committed, limit)}><span style={{ width: `${percentage}%` }} /></div>}
  </article>;
}

const statusLabel: Record<string, string> = { queued: "Queued", running: "Running", succeeded: "Succeeded", failed: "Failed", cancelled: "Cancelled" };

export function AiUsageDashboard({ dashboard, error }: { dashboard: AiUsageDashboardData | null; error: string | null }) {
  return <section className="ai-usage" aria-labelledby="ai-usage-title">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="ai-usage-title">AI usage</h1><p className="crm-subheading">Estimated provider spend and reserved budget, reported separately in USD.</p></div><a className="crm-button" href="/settings">Manage limits</a></header>
    {error && <p className="client-error" role="alert">{error}</p>}
    {!error && dashboard && <>
      <p className="ai-usage-period">Daily and monthly totals use UTC. Activity chart: {dashboard.periodLabel.toLowerCase()}.</p>
      {dashboard.truncated && <p className="ai-usage-notice" role="status">This report reached its display limit; totals may exclude older records within the period.</p>}
      <div className="ai-usage-metrics" aria-label="AI budget summary">
        <BudgetMetric title="Today" spent={dashboard.metrics.todayCost} reserved={dashboard.metrics.todayReserved} limit={dashboard.metrics.todayLimit} tokens={dashboard.metrics.todayTokens} />
        <BudgetMetric title="This month" spent={dashboard.metrics.monthCost} reserved={dashboard.metrics.monthReserved} limit={dashboard.metrics.monthLimit} tokens={dashboard.metrics.monthTokens} />
      </div>
      <p className="ai-usage-slot-caps">Combined caps for enabled slots, separate from owner limits: {usd(dashboard.metrics.slotDailyLimits)} daily · {usd(dashboard.metrics.slotMonthlyLimits)} monthly.</p>
      <div className="ai-usage-statuses" aria-label="Recent run status counts">
        <p><strong>{integer(dashboard.statuses.succeeded)}</strong><span>Succeeded</span></p><p><strong>{integer(dashboard.statuses.failed)}</strong><span>Failed</span></p><p><strong>{integer(dashboard.statuses.running + dashboard.statuses.queued)}</strong><span>Queued or running</span></p><p><strong>{integer(dashboard.statuses.cancelled)}</strong><span>Cancelled</span></p><p><strong>{integer(dashboard.metrics.activeReservations)}</strong><span>Active reservations</span></p>
      </div>
      <div className="ai-usage-panels">
        <section className="client-panel" aria-labelledby="ai-usage-trend-title"><div className="client-panel-heading"><div><p className="client-eyebrow">ESTIMATED USD</p><h2 id="ai-usage-trend-title">Daily usage</h2></div><span>{dashboard.periodLabel}</span></div>
          {dashboard.providerModels.length === 0 ? <div className="client-empty">No AI usage has been recorded in this period. Provider costs will appear here after an approved AI workflow runs.</div> : <>
            <ol className="ai-usage-chart" aria-label="Estimated daily AI cost in USD">{dashboard.trend.map((item) => {
              const maximum = Math.max(...dashboard.trend.map((point) => point.cost), 0.000001);
              const width = item.cost === 0 ? 0 : Math.max(1, item.cost / maximum * 100);
              return <li key={item.date}><time dateTime={item.date}>{dateLabel(item.date)}</time><span className="ai-usage-bar-track"><span className="ai-usage-bar" style={{ width: `${width}%` }} /></span><strong>{usd(item.cost)}</strong></li>;
            })}</ol>
            <div className="ai-usage-provider-list"><h3>By provider and model</h3>{dashboard.providerModels.map((item) => <p key={`${item.provider}:${item.model}`}><span>{item.provider} · {item.model}</span><strong>{usd(item.cost)}</strong><small>{integer(item.tokens)} tokens</small></p>)}</div>
          </>}
        </section>
        <section className="client-panel" aria-labelledby="ai-usage-runs-title"><div className="client-panel-heading"><div><p className="client-eyebrow">RUN HISTORY</p><h2 id="ai-usage-runs-title">Recent runs</h2></div><span>Last 30 days</span></div>
          {!dashboard.recentRuns.length ? <div className="client-empty">No AI runs yet. Configured slots do not run until an agent feature is separately approved.</div> : <div className="crm-table-scroll"><table className="crm-table ai-usage-table"><thead><tr><th>Slot</th><th>Status</th><th>Provider / model</th><th>Started (UTC)</th><th>Tokens</th><th>Est. USD</th><th>Error code</th></tr></thead><tbody>{dashboard.recentRuns.map((run) => <tr key={run.id}><td>{run.agent_key.replaceAll("_", " ")}</td><td><span className={`ai-usage-run-status status-${run.status}`}>{statusLabel[run.status]}</span></td><td>{run.provider && run.model_id ? <>{run.provider}<br /><span className="crm-muted">{run.model_id}</span></> : "—"}</td><td>{timestamp(run.started_at ?? run.created_at)}</td><td>{integer(run.usage.tokens)}</td><td>{usd(run.usage.cost)}</td><td>{run.error_code ?? "—"}</td></tr>)}</tbody></table></div>}
        </section>
      </div>
      <p className="ai-usage-footnote">Provider usage costs are estimates based on saved price rates and provider token counts. Reserved amounts are not settled charges. Provider billing may differ.</p>
    </>}
  </section>;
}
