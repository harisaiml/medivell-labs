"use client";

import { useActionState } from "react";
import { previewResearchAction, runResearchAction, saveResearchArtifactAction, type ResearchRunState } from "../actions";

type Preview = Awaited<ReturnType<typeof previewResearchAction>>["preview"];
const initialPreview: { preview: Preview; error: string | null } = { preview: null, error: null };

function SaveReport({ result }: { result: NonNullable<ResearchRunState["result"]> }) {
  const [state, action, pending] = useActionState(async (_previous: { error: string | null; saved: boolean }, formData: FormData) => {
    const response = await saveResearchArtifactAction(formData);
    return { error: response.error, saved: !response.error };
  }, { error: null, saved: false });
  return <form action={action} className="assistant-save-form">
    <input type="hidden" name="runId" value={result.runId} /><input type="hidden" name="report" value={result.report} />
    <input type="hidden" name="sources" value={JSON.stringify(result.sources)} /><input type="hidden" name="searchCalls" value={result.searchCalls} />
    <button className="crm-button" type="submit" disabled={pending}>{pending ? "Saving…" : "Save private report"}</button>
    {state.error && <p role="alert">{state.error}</p>}{state.saved && <span className="assistant-save-help" role="status">Saved to private AI artifacts.</span>}
  </form>;
}

function initialRun(idempotencyKey: string) { return { result: null, error: null, idempotencyKey }; }

export function ResearchWorkspace({ initialIdempotencyKey }: { initialIdempotencyKey: string }) {
  const [previewState, previewAction, previewPending] = useActionState(previewResearchAction, initialPreview);
  const [runState, runAction, runPending] = useActionState(runResearchAction, initialRun(initialIdempotencyKey));
  const preview = previewState.preview;
  return <section className="assistant-workspace" aria-labelledby="research-title">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · AI WORKSPACE</p><h1 id="research-title">Research agent</h1><p className="crm-subheading">Search public sources, review the exact request first, and save a cited report privately.</p></div></header>
    <div className="assistant-provider-notice" role="note"><strong>Public web search data notice</strong><p>After you confirm, only your question and optional public-research scope are sent to the configured OpenAI model with hosted web search. No CRM, client, project, finance, workflow, or saved artifact data is included. Web pages and model output are untrusted; links are shown as sources and are not independently verified by AgencyOS.</p></div>
    {!preview && <form action={previewAction} className="assistant-form">
      <input type="hidden" name="idempotencyKey" value={runState.idempotencyKey} />
      <label htmlFor="research-question">Research question</label><textarea id="research-question" name="question" rows={4} maxLength={3000} required placeholder="What would you like to investigate?" />
      <div className="research-scope-grid">
        <label htmlFor="research-geography">Geography <span>(optional)</span></label><input id="research-geography" name="geography" maxLength={120} />
        <label htmlFor="research-industry">Industry <span>(optional)</span></label><input id="research-industry" name="industry" maxLength={120} />
        <label htmlFor="research-service">Service or topic <span>(optional)</span></label><input id="research-service" name="service" maxLength={120} />
        <label htmlFor="research-time-window">Time window <span>(optional)</span></label><input id="research-time-window" name="timeWindow" maxLength={80} placeholder="e.g. 2024–2026" />
      </div>
      <label htmlFor="research-domains">Allowed source domains <span>(optional · comma or space separated, up to 10)</span></label><input id="research-domains" name="allowedDomains" maxLength={2600} placeholder="who.int, pubmed.ncbi.nlm.nih.gov" />
      <p className="assistant-save-help">Limits: up to 3 hosted searches per run. Search and token costs are estimates, and the configured cap is checked before the provider call.</p>
      {previewState.error && <p role="alert" className="assistant-error">{previewState.error}</p>}
      <button className="crm-button primary" type="submit" disabled={previewPending}>{previewPending ? "Preparing review…" : "Review request before search"}</button>
    </form>}
    {preview && <section className="assistant-preview client-panel" aria-labelledby="research-preview-title">
      <div className="client-panel-heading"><div><p className="client-eyebrow">NO PROVIDER CALL YET</p><h2 id="research-preview-title">Review exact request</h2></div><span>{preview.provider} · {preview.model}</span></div>
      <p className="assistant-save-help">Search-call ceiling: {preview.searchCallCap} · configured price: ${(preview.searchPriceMicros / 1_000_000).toFixed(6)} per call · per-run cap: ${preview.maxRunCostUsd.toFixed(2)} · input/output token ceilings: {preview.maxInputTokens}/{preview.maxOutputTokens}. Search-result token use can vary, so the provider’s final cost may exceed this estimate.</p>
      <h3 className="assistant-preview-label">Fixed research instructions</h3><pre className="assistant-payload-preview">{preview.system}</pre>
      <h3 className="assistant-preview-label">Exact public request</h3><pre className="assistant-payload-preview">{preview.input}</pre>
      <form action={runAction} className="assistant-confirm-form">
        <input type="hidden" name="question" value={preview.question} /><input type="hidden" name="geography" value={preview.geography} /><input type="hidden" name="industry" value={preview.industry} /><input type="hidden" name="service" value={preview.service} /><input type="hidden" name="timeWindow" value={preview.timeWindow} />
        <input type="hidden" name="allowedDomains" value={preview.allowedDomains.join(" ")} /><input type="hidden" name="idempotencyKey" value={preview.idempotencyKey} /><input type="hidden" name="reviewDigest" value={preview.digest} />
        <label className="assistant-consent"><input type="checkbox" name="reviewConfirmed" value="true" required /><span>I reviewed the exact public request and want to send it to this OpenAI model now.</span></label>
        {runState.error && <p role="alert" className="assistant-error">{runState.error}</p>}
        <div className="assistant-preview-actions"><button className="crm-button primary" type="submit" disabled={runPending}>{runPending ? "Searching public sources…" : "Confirm and research"}</button><a className="crm-button" href="/research">Edit request</a></div>
      </form>
    </section>}
    {runState.result && <section className="assistant-answer client-panel" aria-labelledby="research-report-title">
      <div className="client-panel-heading"><div><p className="client-eyebrow">PUBLIC WEB RESEARCH · COST ESTIMATE ${runState.result.estimatedCostUsd.toFixed(6)}</p><h2 id="research-report-title">Research report</h2></div></div>
      <p className="assistant-answer-text">{runState.result.report}</p>
      <h3 className="assistant-preview-label">Sources ({runState.result.sources.length})</h3>
      {runState.result.sources.length ? <ol className="research-sources">{runState.result.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a><span> · Retrieved {source.retrievedOn}</span></li>)}</ol> : <p className="assistant-save-help">The provider returned no valid HTTPS source citations. Treat this report as unverified.</p>}
      <p className="assistant-save-help">Search calls used: {runState.result.searchCalls}. AgencyOS did not independently verify these sources.</p>
      <SaveReport result={runState.result} />
    </section>}
  </section>;
}
