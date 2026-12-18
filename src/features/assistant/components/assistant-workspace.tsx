"use client";

import { useActionState, useMemo, useState } from "react";
import { runAssistantAction, previewAssistantAction, saveAssistantArtifactAction } from "../actions";

type LeadOption = { id: string; company_name: string; industry: string | null; status: string };
type ProjectOption = { id: string; name: string; status: string };

function SaveAnswer({ runId, answer }: { runId: string; answer: string }) {
  const [state, action, pending] = useActionState(async (_previous: { error: string | null; saved: boolean }, formData: FormData) => {
    const result = await saveAssistantArtifactAction(formData);
    return { error: result.error, saved: !result.error };
  }, { error: null, saved: false });
  return <form action={action} className="assistant-save-form">
    <input type="hidden" name="runId" value={runId} /><input type="hidden" name="answer" value={answer} />
    <button className="crm-button" type="submit" disabled={pending}>{pending ? "Saving…" : "Save private copy"}</button>
    {state.error && <p role="alert">{state.error}</p>}
    {state.saved && <span className="assistant-save-help" role="status">Saved to private AI artifacts.</span>}
  </form>;
}

export function AssistantWorkspace({ initialIdempotencyKey, leadOptions, leadOptionsError, projectOptions, projectOptionsError }: { initialIdempotencyKey: string; leadOptions: LeadOption[]; leadOptionsError: string | null; projectOptions: ProjectOption[]; projectOptionsError: string | null }) {
  const [previewState, previewAction, previewPending] = useActionState(previewAssistantAction, { preview: null, error: null });
  const [runState, runAction, runPending] = useActionState(runAssistantAction, { answer: null, runId: null, error: null, idempotencyKey: initialIdempotencyKey });
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [leadSearch, setLeadSearch] = useState("");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [projectSearch, setProjectSearch] = useState("");
  const filteredLeads = useMemo(() => leadOptions.filter((lead) => `${lead.company_name} ${lead.industry ?? ""}`.toLowerCase().includes(leadSearch.trim().toLowerCase())), [leadOptions, leadSearch]);
  const filteredProjects = useMemo(() => projectOptions.filter((project) => `${project.name} ${project.status}`.toLowerCase().includes(projectSearch.trim().toLowerCase())), [projectOptions, projectSearch]);

  function toggleLead(id: string, checked: boolean) {
    setSelectedLeadIds((current) => checked ? (current.length >= 10 ? current : [...current, id]) : current.filter((item) => item !== id));
  }
  function toggleProject(id: string, checked: boolean) {
    setSelectedProjectIds((current) => checked ? (current.length >= 5 ? current : [...current, id]) : current.filter((item) => item !== id));
  }

  return <section className="assistant-workspace" aria-labelledby="assistant-title">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · AI WORKSPACE</p><h1 id="assistant-title">Personal assistant</h1><p className="crm-subheading">Prepare a request, review exactly what will be sent, then confirm before it leaves AgencyOS.</p></div></header>
    <div className="assistant-provider-notice" role="note"><strong>Provider data notice</strong><p>Only after your final confirmation, your question, supplied context, selected leads’ allowlisted CRM fields, and anonymized status/date data for selected projects are sent to the displayed provider/model. Project names and IDs, client identity, descriptions, tasks and milestone details, contact details, notes, activities, and deals are excluded. Do not include credentials or payment details.</p></div>

    {!previewState.preview && <form action={previewAction} className="assistant-form">
      <input type="hidden" name="idempotencyKey" value={runState.idempotencyKey} />
      <label htmlFor="assistant-question">Question</label><textarea id="assistant-question" name="question" rows={4} maxLength={4000} required placeholder="What would you like help thinking through?" />
      <label htmlFor="assistant-context">Context <span>(optional, up to 8,000 characters)</span></label><textarea id="assistant-context" name="context" rows={6} maxLength={8000} placeholder="Add only the details needed to answer." />
      <fieldset className="assistant-lead-picker"><legend>CRM leads <span>(optional · up to 10)</span></legend>
        <label htmlFor="assistant-lead-search">Find a lead</label><input id="assistant-lead-search" type="search" value={leadSearch} onChange={(event) => setLeadSearch(event.target.value)} placeholder="Search company or industry" />
        <p className="assistant-lead-count" aria-live="polite">{selectedLeadIds.length} of 10 selected · choose from the 100 most recent leads</p>
        {leadOptionsError && <p role="status" className="assistant-save-help">{leadOptionsError}</p>}
        {!leadOptions.length ? <p className="assistant-save-help">No CRM leads available to select.</p> : <div className="assistant-lead-list" aria-label="Available CRM leads">
          {filteredLeads.map((lead) => <label key={lead.id}><input type="checkbox" name="leadIds" value={lead.id} checked={selectedLeadIds.includes(lead.id)} disabled={!selectedLeadIds.includes(lead.id) && selectedLeadIds.length >= 10} onChange={(event) => toggleLead(lead.id, event.target.checked)} /><span><strong>{lead.company_name}</strong><small>{lead.industry ?? "Industry not set"} · {lead.status.replaceAll("_", " ")}</small></span></label>)}
          {!filteredLeads.length && <p className="assistant-save-help">No leads match this search.</p>}
        </div>}
      </fieldset>
      <fieldset className="assistant-lead-picker"><legend>Projects <span>(optional · up to 5)</span></legend>
        <label htmlFor="assistant-project-search">Find a project</label><input id="assistant-project-search" type="search" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Search project name or status" />
        <p className="assistant-lead-count" aria-live="polite">{selectedProjectIds.length} of 5 selected · choose from the 50 most recent projects</p>
        {projectOptionsError && <p role="status" className="assistant-save-help">{projectOptionsError}</p>}
        {!projectOptions.length ? <p className="assistant-save-help">No projects available to select.</p> : <div className="assistant-lead-list" aria-label="Available projects">
          {filteredProjects.map((project) => <label key={project.id}><input type="checkbox" name="projectIds" value={project.id} checked={selectedProjectIds.includes(project.id)} disabled={!selectedProjectIds.includes(project.id) && selectedProjectIds.length >= 5} onChange={(event) => toggleProject(project.id, event.target.checked)} /><span><strong>{project.name}</strong><small>{project.status.replaceAll("_", " ")}</small></span></label>)}
          {!filteredProjects.length && <p className="assistant-save-help">No projects match this search.</p>}
        </div>}
      </fieldset>
      <label className="assistant-consent"><input type="checkbox" name="providerNotice" value="true" required /><span>I understand that after I review and confirm, the described request data will be sent to the displayed provider/model.</span></label>
      {previewState.error && <p role="alert" className="assistant-error">{previewState.error}</p>}
      <button className="crm-button primary" type="submit" disabled={previewPending}>{previewPending ? "Preparing preview…" : "Review data to be sent"}</button>
    </form>}

    {previewState.preview && <section className="assistant-preview client-panel" aria-labelledby="assistant-preview-title">
      <div className="client-panel-heading"><div><p className="client-eyebrow">NO PROVIDER CALL YET</p><h2 id="assistant-preview-title">Review exact request</h2></div><span>{previewState.preview.provider} · {previewState.preview.model}</span></div>
      <p className="assistant-save-help">Review both parts of the request. They are shown as escaped text and will be sent only after you confirm.</p>
      <h3 className="assistant-preview-label">Fixed assistant instructions</h3>
      <pre className="assistant-payload-preview">{previewState.preview.system}</pre>
      <h3 className="assistant-preview-label">Exact JSON input</h3>
      <pre className="assistant-payload-preview">{previewState.preview.input}</pre>
      <form action={runAction} className="assistant-confirm-form">
        <input type="hidden" name="question" value={previewState.preview.question} />
        <input type="hidden" name="context" value={previewState.preview.context} />
        <input type="hidden" name="idempotencyKey" value={previewState.preview.idempotencyKey} />
        <input type="hidden" name="providerNotice" value="true" />
        <input type="hidden" name="reviewDigest" value={previewState.preview.digest} />
        {previewState.preview.leadIds.map((id) => <input key={id} type="hidden" name="leadIds" value={id} />)}
        {previewState.preview.projectIds.map((id) => <input key={id} type="hidden" name="projectIds" value={id} />)}
        <label className="assistant-consent"><input type="checkbox" name="reviewConfirmed" value="true" required /><span>I reviewed this exact payload and want to send it now.</span></label>
        {runState.error && <p role="alert" className="assistant-error">{runState.error}</p>}
        <div className="assistant-preview-actions"><button className="crm-button primary" type="submit" disabled={runPending}>{runPending ? "Sending…" : "Confirm and run"}</button><a className="crm-button" href="/assistant">Edit request</a></div>
      </form>
    </section>}

    {runState.answer && runState.runId && <section className="assistant-answer client-panel" aria-labelledby="assistant-answer-title"><div className="client-panel-heading"><div><p className="client-eyebrow">RESPONSE</p><h2 id="assistant-answer-title">Assistant answer</h2></div></div><p className="assistant-answer-text">{runState.answer}</p><SaveAnswer runId={runState.runId} answer={runState.answer} /></section>}
  </section>;
}
