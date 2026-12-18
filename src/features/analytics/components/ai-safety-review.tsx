import { decideAiApproval, deleteAiArtifact } from "../safety-actions";

type ReviewData = Awaited<ReturnType<typeof import("../safety-queries").loadAiSafetyReview>>;

export function AiSafetyReview({ data }: { data: ReviewData }) {
  return <section className="ai-safety-review" aria-label="AI safety review">
    {data.error && <p className="client-error" role="alert">{data.error}</p>}
    <section className="client-panel" aria-labelledby="ai-approvals-title">
      <div className="client-panel-heading"><div><p className="client-eyebrow">OWNER REVIEW</p><h2 id="ai-approvals-title">Approval requests</h2></div></div>
      {!data.approvals.length ? <p className="client-empty">No pending or recent approval requests.</p> : <ul className="ai-safety-list">{data.approvals.map((approval) => <li key={approval.id}>
        <div><strong>{approval.action_key}</strong><p>{approval.preview}</p><small>Run {approval.run_id} · {approval.status} · Expires {new Date(approval.expires_at).toLocaleString()}</small></div>
        {approval.status === "pending" && <div className="ai-safety-actions"><form action={decideAiApproval}><input type="hidden" name="id" value={approval.id} /><input type="hidden" name="approve" value="true" /><button className="crm-button" type="submit">Approve</button></form><form action={decideAiApproval}><input type="hidden" name="id" value={approval.id} /><input type="hidden" name="approve" value="false" /><button className="crm-button crm-button-secondary" type="submit">Deny</button></form></div>}
      </li>)}</ul>}
      <p className="ai-safety-note">This page records approval decisions. A task batch is created only through the Planning Agent’s separate, exact-batch execution flow.</p>
    </section>
    <section className="client-panel" aria-labelledby="ai-artifacts-title">
      <div className="client-panel-heading"><div><p className="client-eyebrow">PRIVATE FILES</p><h2 id="ai-artifacts-title">AI artifacts</h2></div><span>Max 2 MiB · JSON, Markdown, text</span></div>
      {!data.artifacts.length ? <p className="client-empty">No AI artifacts stored.</p> : <ul className="ai-safety-list">{data.artifacts.map((artifact) => <li key={artifact.id}>
        <div><strong>{artifact.file_name}</strong><small>{(artifact.size_bytes / 1024).toFixed(1)} KB · SHA-256 {artifact.sha256.slice(0, 12)}… · Run {artifact.run_id}</small></div>
        <div className="ai-safety-actions"><a className="crm-button" href={`/api/ai/artifacts/${artifact.id}`}>Download</a><form action={deleteAiArtifact}><input type="hidden" name="id" value={artifact.id} /><button className="crm-button crm-button-secondary" type="submit">Delete</button></form></div>
      </li>)}</ul>}
    </section>
  </section>;
}
