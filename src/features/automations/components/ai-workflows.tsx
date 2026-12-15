import type { AiWorkflowsData, N8nExecution } from "../domain";
import type { WorkflowAsset, WorkflowNote } from "../hub-domain";
import { WorkflowAssetCard } from "./workflow-asset-card";
import { WorkflowNoteCard } from "./workflow-note-card";
import { WorkflowNoteForm } from "./workflow-note-form";
import { WorkflowUploadForm } from "./workflow-upload-form";

function timestamp(value: string | null) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
}

function workflowName(execution: N8nExecution, names: Map<string, string>) {
  return names.get(execution.workflowId) ?? "Workflow unavailable";
}

const statusClass: Record<N8nExecution["status"], string> = {
  Succeeded: "succeeded", Failed: "failed", Running: "running", Waiting: "waiting", Crashed: "failed", Unknown: "unknown",
};

type N8nPanel = {
  data: (AiWorkflowsData & { instanceUrl: string }) | null;
  state: "connected" | "unconfigured" | "misconfigured" | "unavailable";
  error: string | null;
};

export function AiWorkflows({ notes, assets, dataError, n8n }: {
  notes: WorkflowNote[];
  assets: WorkflowAsset[];
  dataError: string | null;
  n8n: N8nPanel;
}) {
  const names = new Map(n8n.data?.workflows.map(({ id, name }) => [id, name]) ?? []);
  return <section className="ai-workflows" aria-labelledby="ai-workflows-title">
    <header className="crm-page-heading">
      <div><p className="crm-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="ai-workflows-title">AI Workflows</h1><p className="crm-subheading">Capture ideas, keep workflow exports close, and track connected automation runs.</p></div>
      {n8n.data && <a className="crm-button" href={n8n.data.instanceUrl} target="_blank" rel="noopener noreferrer">Open n8n <span aria-hidden="true">↗</span></a>}
    </header>
    {dataError && <p className="client-error" role="alert">{dataError}</p>}

    <section className="workflow-hub-section" id="workflow-notes" aria-labelledby="workflow-notes-title">
      <div className="workflow-hub-heading"><div><p className="crm-eyebrow">IDEA BOARD</p><h2 id="workflow-notes-title">Sticky notes</h2><p>Park workflow ideas and next steps here.</p></div><span className="badge">{notes.length} notes</span></div>
      <div className="workflow-note-board"><div className="workflow-sticky workflow-sticky-new"><WorkflowNoteForm /></div>
        {notes.map((note) => <WorkflowNoteCard key={note.id} note={note} />)}
      </div>
    </section>

    <section className="workflow-hub-section" id="workflow-library" aria-labelledby="workflow-library-title">
      <div className="workflow-hub-heading"><div><p className="crm-eyebrow">PRIVATE LIBRARY</p><h2 id="workflow-library-title">Saved workflows</h2><p>Keep exports from n8n, Make, Zapier, or other automation tools.</p></div><span className="badge">{assets.length} files</span></div>
      <div className="crm-panel"><div className="crm-panel-heading"><div><h3>Add a workflow file</h3><p>Reference library only. Files are never imported or executed.</p></div></div><WorkflowUploadForm />
        {assets.length === 0 ? <div className="client-empty">Your workflow library is empty. Add a JSON, YAML, Markdown, or text export above.</div> : <div className="workflow-asset-list">{assets.map((asset) => <WorkflowAssetCard key={asset.id} asset={asset} />)}</div>}
      </div>
    </section>

    <section className="workflow-hub-section" id="n8n-activity" aria-labelledby="n8n-activity-title">
      <div className="workflow-hub-heading"><div><p className="crm-eyebrow">OPTIONAL CONNECTION</p><h2 id="n8n-activity-title">n8n activity</h2><p>Live status appears here when a read-only n8n API connection is configured.</p></div><span className={`badge ${n8n.state === "connected" ? "workflow-connection-live" : ""}`}>{n8n.state === "connected" ? "Connected" : "Not connected"}</span></div>
      {n8n.error && <p className="workflow-connection-error" role="status">{n8n.error} Notes and saved files remain available.</p>}
      {n8n.state === "unconfigured" && <p className="workflow-connection-help">To show live activity, configure <code>N8N_API_BASE_URL</code> and <code>N8N_API_KEY</code> as server-only secrets with read-only list scopes.</p>}
      {n8n.data && <N8nActivity data={n8n.data} names={names} />}
    </section>
  </section>;
}

function N8nActivity({ data, names }: { data: AiWorkflowsData & { instanceUrl: string }; names: Map<string, string> }) {
  return <>
    {data.truncated && <p className="ai-workflows-notice" role="status">Showing the first 100 workflows. Narrow the list in n8n to review the rest.</p>}
    <div className="ai-workflows-summary" aria-label="Workflow summary"><article><span>Workflows shown</span><strong>{data.workflows.length}</strong></article><article><span>Active</span><strong>{data.workflows.filter((item) => item.active && !item.isArchived).length}</strong></article><article><span>Recent executions</span><strong>{data.executions.length}</strong></article><article><span>Connection</span><strong className="ai-workflows-connected">Connected</strong></article></div>
    <div className="ai-workflows-panels">
      <section className="crm-panel" aria-labelledby="ai-workflows-list-title"><div className="crm-panel-heading"><div><h3 id="ai-workflows-list-title">Workflows</h3><p>Names, status, and last update only.</p></div><span className="badge">Read only</span></div>
        {data.workflows.length === 0 ? <p className="client-empty">No workflows are visible to this API key.</p> : <div className="crm-table-scroll"><table className="crm-table ai-workflows-table"><thead><tr><th>Name</th><th>Status</th><th>Updated</th></tr></thead><tbody>{data.workflows.map((workflow) => <tr key={workflow.id}><td>{workflow.name}</td><td><span className={`ai-workflows-state ${workflow.isArchived ? "archived" : workflow.active ? "active" : "inactive"}`}>{workflow.isArchived ? "Archived" : workflow.active ? "Active" : "Inactive"}</span></td><td>{timestamp(workflow.updatedAt)}</td></tr>)}</tbody></table></div>}
      </section>
      <section className="crm-panel" aria-labelledby="ai-workflows-runs-title"><div className="crm-panel-heading"><div><h3 id="ai-workflows-runs-title">Recent executions</h3><p>Execution input and output data are not loaded.</p></div><span className="badge">Last 50</span></div>
        {!data.executions.length ? <p className="client-empty">No recent executions were returned.</p> : <div className="crm-table-scroll"><table className="crm-table ai-workflows-table"><thead><tr><th>Workflow</th><th>Status</th><th>Started</th></tr></thead><tbody>{data.executions.map((execution) => <tr key={execution.id}><td>{workflowName(execution, names)}</td><td><span className={`ai-workflows-state execution-${statusClass[execution.status]}`}>{execution.status}</span></td><td>{timestamp(execution.startedAt)}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  </>;
}
