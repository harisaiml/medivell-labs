"use client";

import { useActionState, useMemo, useState } from "react";
import { approveLeadImportAction, previewLeadDiscoveryAction, runLeadDiscoveryAction, saveLeadDiscoveryArtifactAction, type LeadDiscoveryRunState } from "../actions";

type Preview = Awaited<ReturnType<typeof previewLeadDiscoveryAction>>["preview"];
type DuplicateResult = NonNullable<LeadDiscoveryRunState["duplicates"]>[number];
const initialPreview: { preview: Preview; error: string | null } = { preview: null, error: null };
const initialImport = { approvalId: null, createdCount: null, error: null };

function SaveReport({ result }: { result: NonNullable<LeadDiscoveryRunState["result"]> }) {
  const [state, action, pending] = useActionState(async (_previous: { error: string | null; saved: boolean }, formData: FormData) => {
    const response = await saveLeadDiscoveryArtifactAction(formData);
    return { error: response.error, saved: !response.error };
  }, { error: null, saved: false });
  return <form action={action} className="assistant-save-form">
    <input type="hidden" name="runId" value={result.runId} /><input type="hidden" name="result" value={JSON.stringify({ candidates: result.candidates, sources: result.sources, searchCalls: result.searchCalls })} />
    <button className="crm-button" type="submit" disabled={pending}>{pending ? "Saving…" : "Save private discovery report"}</button>
    {state.error && <p role="alert">{state.error}</p>}{state.saved && <span className="assistant-save-help" role="status">Saved to private AI artifacts.</span>}
  </form>;
}

function initialRun(idempotencyKey: string): LeadDiscoveryRunState { return { result: null, duplicates: null, duplicateError: null, error: null, idempotencyKey }; }

function CandidateReview({ result, duplicates }: { result: NonNullable<LeadDiscoveryRunState["result"]>; duplicates: DuplicateResult[] | null }) {
  const [candidates, setCandidates] = useState(result.candidates);
  const [selected, setSelected] = useState(() => result.candidates.map((_, index) => {
    const duplicate = duplicates?.[index];
    return !duplicate || (duplicate.duplicateLeadIds.length === 0 && !duplicate.duplicateCandidate);
  }));
  const [state, action, pending] = useActionState(approveLeadImportAction, initialImport);
  const batch = useMemo(() => ({ candidates: candidates.filter((_, index) => selected[index]).map(({ companyName, website, industry, country, location, servicesRequired, evidenceSummary, evidenceUrl }) => ({ companyName, website, industry, country, location, servicesRequired, evidenceSummary, evidenceUrl })) }), [candidates, selected]);
  const selectedCount = batch.candidates.length;
  const locked = Boolean(state.approvalId);

  return <section className="lead-discovery-review client-panel" aria-labelledby="lead-results-title">
    <div className="client-panel-heading"><div><p className="client-eyebrow">PUBLIC SOURCES · COST ESTIMATE ${result.estimatedCostUsd.toFixed(6)}</p><h2 id="lead-results-title">Review discovered businesses</h2></div><span>{result.candidates.length} candidates</span></div>
    <p className="assistant-save-help">Search calls used: {result.searchCalls}. Results are suggestions based on public citations; AgencyOS did not independently verify these sites. No records have been added to CRM.</p>
    {duplicates === null ? <p className="assistant-error" role="alert">Duplicate checking did not complete. Import is disabled until CRM duplicate checks succeed.</p> : null}
    {candidates.map((candidate, index) => {
      const duplicate = duplicates?.[index];
      const isDuplicate = (duplicate?.duplicateLeadIds.length ?? 0) > 0 || Boolean(duplicate?.duplicateCandidate);
      return <article className="lead-discovery-candidate" key={`${result.runId}-${index}`}>
        <label className="lead-discovery-select"><input type="checkbox" checked={selected[index] ?? false} disabled={locked || isDuplicate} onChange={(event) => setSelected((current) => current.map((value, itemIndex) => itemIndex === index ? event.target.checked : value))} /><span>{isDuplicate ? "Existing CRM match" : "Select for CRM import"}</span></label>
        {isDuplicate && <p className="lead-discovery-duplicate" role="note">Possible duplicate: {duplicate?.duplicateNames.join(", ") || (duplicate?.duplicateCandidate ? "Another candidate in this result" : "Existing CRM match")}. Remove it from this batch before importing.</p>}
        <div className="lead-discovery-candidate-grid">
          <label>Business name<input value={candidate.companyName} maxLength={160} disabled={locked} onChange={(event) => setCandidates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, companyName: event.target.value } : item))} /></label>
          <label>Official website<input type="url" value={candidate.website ?? ""} maxLength={2048} disabled={locked} onChange={(event) => setCandidates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, website: event.target.value || null } : item))} /></label>
          <label>Industry<input value={candidate.industry} maxLength={120} disabled={locked} onChange={(event) => setCandidates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, industry: event.target.value } : item))} /></label>
          <label>Location<input value={[candidate.location, candidate.country].filter(Boolean).join(", ")} maxLength={260} disabled readOnly /></label>
        </div>
        <p>{candidate.qualification}</p>
        <p className="assistant-save-help">Evidence: {candidate.evidenceSummary} · Confidence: {candidate.confidence}</p>
        <a href={candidate.evidenceUrl} target="_blank" rel="noopener noreferrer">Review public evidence</a>
      </article>;
    })}
    <form action={action} className="lead-discovery-import-form">
      <input type="hidden" name="runId" value={result.runId} /><input type="hidden" name="batch" value={JSON.stringify(batch)} />
      {state.approvalId && <input type="hidden" name="approvalId" value={state.approvalId} />}
      {state.createdCount === null && <label className="assistant-consent"><input type="checkbox" name="approvalConfirmed" value="true" required disabled={locked} /><span>I reviewed these exact business details and approve importing the selected candidates as new CRM leads.</span></label>}
      {state.error && <p role="alert" className="assistant-error">{state.error}</p>}
      {state.createdCount !== null && <p role="status" className="assistant-save-help">{state.createdCount > 0 ? `${state.createdCount} lead${state.createdCount === 1 ? "" : "s"} added to CRM.` : "This approval was already executed. No duplicate leads were created."}</p>}
      <button className="crm-button primary" type="submit" disabled={pending || selectedCount === 0 || duplicates === null || state.createdCount !== null}>{pending ? "Importing reviewed leads…" : state.approvalId ? "Retry approved import" : `Approve import of ${selectedCount} selected lead${selectedCount === 1 ? "" : "s"}`}</button>
    </form>
    <SaveReport result={result} />
  </section>;
}

export function LeadDiscoveryWorkspace({ initialIdempotencyKey }: { initialIdempotencyKey: string }) {
  const [previewState, previewAction, previewPending] = useActionState(previewLeadDiscoveryAction, initialPreview);
  const [runState, runAction, runPending] = useActionState(runLeadDiscoveryAction, initialRun(initialIdempotencyKey));
  const [editing, setEditing] = useState(false);
  const preview = previewState.preview;
  return <section className="assistant-workspace" aria-labelledby="lead-discovery-title">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · AI WORKSPACE</p><h1 id="lead-discovery-title">Lead Discovery</h1><p className="crm-subheading">Find a short list of businesses from public sources. Review each source and approve any CRM import yourself.</p></div></header>
    <div className="assistant-provider-notice" role="note"><strong>Public-source data notice</strong><p>After confirmation, only your industry, geography, service filters, exclusions, and optional approved domains go to the configured OpenAI model with hosted public search. No CRM data, contact details, credentials, client records, or financial data are sent to the provider. Results may be inaccurate; review the cited public evidence. AgencyOS does not crawl or fetch candidate URLs.</p></div>
    {(!preview || editing) && !runState.result && <form action={async (formData) => { await previewAction(formData); setEditing(false); }} className="assistant-form">
      <input type="hidden" name="idempotencyKey" value={preview?.idempotencyKey ?? runState.idempotencyKey} /><input type="hidden" name="providerNotice" value="true" />
      <div className="lead-discovery-filter-grid">
        <label htmlFor="lead-discovery-industry">Industry<input id="lead-discovery-industry" name="industry" maxLength={120} required defaultValue={preview?.industry ?? ""} placeholder="Healthcare providers" /></label>
        <label htmlFor="lead-discovery-geography">Geography<input id="lead-discovery-geography" name="geography" maxLength={120} required defaultValue={preview?.geography ?? ""} placeholder="Lahore, Pakistan" /></label>
        <label htmlFor="lead-discovery-services">Services of interest <span>(comma separated, up to 8)</span><input id="lead-discovery-services" name="services" maxLength={820} defaultValue={preview?.services.join(", ") ?? ""} placeholder="AI workflows, digital marketing" /></label>
      </div>
      <label htmlFor="lead-discovery-domains">Approved domains <span>(optional · comma separated, up to 10)</span><input id="lead-discovery-domains" name="allowedDomains" maxLength={2600} defaultValue={preview?.allowedDomains.join(", ") ?? ""} placeholder="industry-association.org, official-directory.com" /></label>
      <label htmlFor="lead-discovery-exclusions">Exclude businesses <span>(one per line, up to 20)</span><textarea id="lead-discovery-exclusions" name="excludedCompanies" rows={3} maxLength={3400} defaultValue={preview?.excludedCompanies.join("\n") ?? ""} /></label>
      {previewState.error && <p role="alert" className="assistant-error">{previewState.error}</p>}{runState.error && <p role="alert" className="assistant-error">{runState.error}</p>}
      <p className="assistant-save-help">Up to 10 business candidates · 3 hosted search calls · no automatic contact collection or outreach.</p>
      <button className="crm-button primary" type="submit" disabled={previewPending}>{previewPending ? "Preparing review…" : "Review exact request"}</button>
    </form>}
    {preview && !editing && !runState.result && <section className="assistant-preview client-panel" aria-labelledby="lead-discovery-preview-title">
      <div className="client-panel-heading"><div><p className="client-eyebrow">NO PROVIDER CALL YET</p><h2 id="lead-discovery-preview-title">Review exact public request</h2></div><span>{preview.provider} · {preview.model}</span></div>
      <p className="assistant-save-help">Maximum candidates: 10 · search-call ceiling: {preview.searchCallCap} · price: ${(preview.searchPriceMicros / 1_000_000).toFixed(6)} per call · per-run cap: ${preview.maxRunCostUsd.toFixed(2)} · token ceilings: {preview.maxInputTokens}/{preview.maxOutputTokens}. Provider search-result token usage varies, so costs are estimates.</p>
      <h3 className="assistant-preview-label">Fixed discovery instructions</h3><pre className="assistant-payload-preview">{preview.system}</pre>
      <h3 className="assistant-preview-label">Exact request</h3><pre className="assistant-payload-preview">{preview.input}</pre>
      <p><strong>Allowed domains:</strong> {preview.allowedDomains.length ? preview.allowedDomains.join(", ") : "No owner-specified domain filter"}</p>
      <form action={runAction} className="assistant-confirm-form">
        <input type="hidden" name="industry" value={preview.industry} /><input type="hidden" name="geography" value={preview.geography} /><input type="hidden" name="services" value={preview.services.join(", ")} /><input type="hidden" name="allowedDomains" value={preview.allowedDomains.join(" ")} /><input type="hidden" name="excludedCompanies" value={preview.excludedCompanies.join("\n")} /><input type="hidden" name="idempotencyKey" value={preview.idempotencyKey} /><input type="hidden" name="providerNotice" value="true" /><input type="hidden" name="reviewDigest" value={preview.digest} />
        <label className="assistant-consent"><input type="checkbox" name="reviewConfirmed" value="true" required /><span>I reviewed the exact public request and want to send it to this OpenAI model now.</span></label>
        {runState.error && <p role="alert" className="assistant-error">{runState.error}</p>}
        <div className="assistant-preview-actions"><button className="crm-button primary" type="submit" disabled={runPending}>{runPending ? "Searching public sources…" : "Confirm and discover"}</button><button className="crm-button" type="button" onClick={() => setEditing(true)}>Edit filters</button></div>
      </form>
    </section>}
    {runState.result && <CandidateReview key={runState.result.runId} result={runState.result} duplicates={runState.duplicates} />}
  </section>;
}
