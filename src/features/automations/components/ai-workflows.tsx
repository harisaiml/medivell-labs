import type { AiWorkflowsData, N8nExecution } from "../domain";

function timestamp(value: string | null) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
}

function workflowName(execution: N8nExecution, names: Map<string, string>) {
  return names.get(execution.workflowId) ?? "Workflow unavailable";
}

const statusClass: Record<N8nExecution["status"], string> = {
  Succeeded: "succeeded", Failed: "failed", Running: "running", Waiting: "waiting", Crashed: "failed", Unknown: "unknown",
};

export function AiWorkflows({
  data,
  state,
  error,
}: {
  data: AiWorkflowsData | null;
  state: "connected" | "unconfigured" | "misconfigured" | "unavailable";
  error: string | null;
}) {
  const names = new Map(data?.workflows.map(({ id, name }) => [id, name]) ?? []);
  return <section className="ai-workflows" aria-labelledby="ai-workflows-title">
    <header className="crm-page-heading">
      <div><p className="crm-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="ai-workflows-title">AI Workflows</h1><p className="crm-subheading">Read-only view of approved n8n workflows and recent activity.</p></div>
      {data && <a className="crm-button" href={data.instanceUrl} target="_blank" rel="noopener noreferrer">Open n8n <span aria-hidden="true">↗</span></a>}
    </header>
    {error && <p className="client-error" role="alert">{error}</p>}
    {state === "unconfigured" && <section className="ai-workflows-setup" aria-labelledby="ai-workflows-setup-title">
      <span className="empty-icon" aria-hidden="true">✳</span><h2 id="ai-workflows-setup-title">Connect your n8n instance</h2>
      <p>Add <code>N8N_API_BASE_URL</code> and <code>N8N_API_KEY</code> to local <code>.env.local</code> or your hosting secrets. The URL should end in <code>/api/v1</code>; keep the key server-side.</p>
      <p>Use a read-only key with <code>workflow:list</code> and <code>execution:list</code>. Execution data is disabled in requests.</p>
    </section>}
    {state === "misconfigured" && <section className="ai-workflows-setup"><h2>Check n8n settings</h2><p>Both server-side n8n values are required. Use an HTTPS URL ending in <code>/api/v1</code>.</p></section>}
    {state === "unavailable" && <section className="ai-workflows-setup"><h2>n8n is unavailable</h2><p>Check the instance URL, API key, network access, and read-only API key scopes, then refresh this page.</p></section>}
    {data && <>
      {data.truncated && <p className="ai-workflows-notice" role="status">Showing the first 100 workflows. Narrow the list in n8n to review the rest.</p>}
      <div className="ai-workflows-summary" aria-label="Workflow summary">
        <article><span>Workflows shown</span><strong>{data.workflows.length}</strong></article>
        <article><span>Active</span><strong>{data.workflows.filter((item) => item.active && !item.isArchived).length}</strong></article>
        <article><span>Recent executions</span><strong>{data.executions.length}</strong></article>
        <article><span>Connection</span><strong className="ai-workflows-connected">Connected</strong></article>
      </div>
      <div className="ai-workflows-panels">
        <section className="crm-panel" aria-labelledby="ai-workflows-list-title">
          <div className="crm-panel-heading"><div><h2 id="ai-workflows-list-title">Workflows</h2><p>Names, status, and last update only.</p></div><span className="badge">Read only</span></div>
          {data.workflows.length === 0 ? <p className="client-empty">No workflows are visible to this API key.</p> : <div className="crm-table-scroll"><table className="crm-table ai-workflows-table"><thead><tr><th>Name</th><th>Status</th><th>Updated</th></tr></thead><tbody>{data.workflows.map((workflow) => <tr key={workflow.id}><td>{workflow.name}</td><td><span className={`ai-workflows-state ${workflow.isArchived ? "archived" : workflow.active ? "active" : "inactive"}`}>{workflow.isArchived ? "Archived" : workflow.active ? "Active" : "Inactive"}</span></td><td>{timestamp(workflow.updatedAt)}</td></tr>)}</tbody></table></div>}
        </section>
        <section className="crm-panel" aria-labelledby="ai-workflows-runs-title">
          <div className="crm-panel-heading"><div><h2 id="ai-workflows-runs-title">Recent executions</h2><p>Execution input and output data are not loaded.</p></div><span className="badge">Last 50</span></div>
          {!data.executions.length ? <p className="client-empty">No recent executions were returned.</p> : <div className="crm-table-scroll"><table className="crm-table ai-workflows-table"><thead><tr><th>Workflow</th><th>Status</th><th>Started</th></tr></thead><tbody>{data.executions.map((execution) => <tr key={execution.id}><td>{workflowName(execution, names)}</td><td><span className={`ai-workflows-state execution-${statusClass[execution.status]}`}>{execution.status}</span></td><td>{timestamp(execution.startedAt)}</td></tr>)}</tbody></table></div>}
        </section>
      </div>
    </>}
  </section>;
}
