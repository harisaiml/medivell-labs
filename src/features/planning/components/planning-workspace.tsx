"use client";

import { useActionState, useState } from "react";
import { approveTaskBatchAction, previewPlanningAction, runPlanningAction, savePlanningArtifactAction, type PlanningRunState } from "../actions";
import type { PlanningOutput } from "../domain";

type ProjectOption = { id: string; name: string; status: string; starts_on: string | null; due_on: string | null };
type Preview = Awaited<ReturnType<typeof previewPlanningAction>>["preview"];

function SavePlan({ runId, output }: { runId: string; output: PlanningOutput }) {
  const [state, action, pending] = useActionState(async (_previous: { error: string | null; saved: boolean }, formData: FormData) => {
    const response = await savePlanningArtifactAction(formData);
    return { error: response.error, saved: !response.error };
  }, { error: null, saved: false });
  return <form action={action} className="assistant-save-form">
    <input type="hidden" name="runId" value={runId} /><input type="hidden" name="output" value={JSON.stringify(output)} />
    <button type="submit" className="crm-button" disabled={pending}>{pending ? "Saving…" : "Save private plan"}</button>
    {state.error && <p role="alert">{state.error}</p>}{state.saved && <span className="assistant-save-help" role="status">Saved to private AI artifacts.</span>}
  </form>;
}

function TaskBatchEditor({ runId, projectId, projectName, tasks }: { runId: string; projectId: string; projectName: string; tasks: PlanningOutput["tasks"] }) {
  const [items, setItems] = useState(tasks);
  const [approval, approveAction, pending] = useActionState(approveTaskBatchAction, { approvalId: null, createdCount: null, error: null });
  function updateTask(index: number, field: keyof (typeof items)[number], value: string | null) {
    setItems((current) => current.map((task, taskIndex) => taskIndex === index ? { ...task, [field]: value } : task));
  }
  return <section className="planning-task-batch" aria-labelledby="planning-task-approval-title">
    <div className="client-panel-heading"><div><p className="client-eyebrow">OPTIONAL PROJECT WRITE</p><h3 id="planning-task-approval-title">Review proposed tasks</h3></div><span>{projectName}</span></div>
    <p className="assistant-save-help">Edit or remove suggestions before approval. Only the tasks shown here will be created in this selected project.</p>
    <form action={approveAction} className="planning-task-form">
      <input type="hidden" name="runId" value={runId} /><input type="hidden" name="taskBatch" value={JSON.stringify({ projectId, tasks: items })} />
      <ol className="planning-task-list">{items.map((task, index) => <li key={index}>
        <label>Title<input value={task.title} maxLength={160} disabled={Boolean(approval.approvalId)} onChange={(event) => updateTask(index, "title", event.target.value)} /></label>
        <label>Description<textarea rows={2} maxLength={500} value={task.description} disabled={Boolean(approval.approvalId)} onChange={(event) => updateTask(index, "description", event.target.value)} /></label>
        <div className="planning-task-fields"><label>Priority<select value={task.priority} disabled={Boolean(approval.approvalId)} onChange={(event) => updateTask(index, "priority", event.target.value)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
          <label>Due date<input type="date" value={task.dueOn ?? ""} disabled={Boolean(approval.approvalId)} onChange={(event) => updateTask(index, "dueOn", event.target.value || null)} /></label>
          {items.length > 1 && <button type="button" disabled={Boolean(approval.approvalId)} className="crm-button crm-button-secondary" onClick={() => setItems((current) => current.filter((_, taskIndex) => taskIndex !== index))}>Remove task</button>}
        </div>
      </li>)}</ol>
      {!approval.approvalId && <label className="assistant-consent"><input type="checkbox" name="approvalConfirmed" value="true" required /><span>I reviewed this exact task batch and approve creating these tasks in {projectName}.</span></label>}
      {approval.error && <p role="alert" className="assistant-error">{approval.error}</p>}
      {approval.createdCount !== null && <p role="status" className="assistant-save-help">{approval.createdCount === 0 ? "This approved task batch was already created." : `${approval.createdCount} task${approval.createdCount === 1 ? "" : "s"} created in ${projectName}.`}</p>}
      {approval.approvalId && approval.createdCount === null ? <>
        <input type="hidden" name="approvalId" value={approval.approvalId} />
        <button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Applying approved tasks…" : "Retry approved task creation"}</button>
      </> : !approval.approvalId ? <button className="crm-button primary" type="submit" disabled={pending || items.length === 0}>{pending ? "Recording approval…" : "Approve and create tasks"}</button> : null}
    </form>
  </section>;
}

function PlanningResult({ runState }: { runState: PlanningRunState }) {
  const output = runState.output;
  if (!output || !runState.runId) return null;
  return <section className="planning-result client-panel" aria-labelledby="planning-result-title">
    <div className="client-panel-heading"><div><p className="client-eyebrow">PLAN · AI GENERATED</p><h2 id="planning-result-title">{output.goal}</h2></div></div>
    <p className="planning-summary">{output.summary}</p>
    <section><h3>Assumptions</h3>{output.assumptions.length ? <ul>{output.assumptions.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>No assumptions listed.</p>}</section>
    <section><h3>Measurable outcomes</h3>{output.outcomes.length ? <ul>{output.outcomes.map((item, index) => <li key={index}><strong>{item.measure}</strong>: {item.target}</li>)}</ul> : <p>No measurable outcomes provided.</p>}</section>
    <section><h3>Phases</h3><ol className="planning-phases">{output.phases.map((phase, index) => <li key={index}><strong>{phase.title}</strong>{phase.timing && <span className="planning-timing">{phase.timing}</span>}<p>{phase.actions}</p></li>)}</ol></section>
    <section><h3>Risks</h3>{output.risks.length ? <ul>{output.risks.map((item, index) => <li key={index}><strong>{item.risk}</strong> — {item.mitigation}</li>)}</ul> : <p>No specific risks identified.</p>}</section>
    <section><h3>KPIs</h3>{output.kpis.length ? <ul>{output.kpis.map((item, index) => <li key={index}><strong>{item.name}</strong>: {item.definition} · Target: {item.target} · Review {item.reviewCadence}</li>)}</ul> : <p>No KPIs proposed.</p>}</section>
    <section><h3>Task proposals ({output.tasks.length})</h3>
      {!runState.projectId && <p className="assistant-save-help">These are suggestions only. Select a project to prepare an approval-gated task batch.</p>}
      {output.tasks.length ? <ol className="planning-task-suggestions">{output.tasks.map((task, index) => <li key={index}><strong>{task.title}</strong><span>{task.priority} · {task.dueOn ? `Due ${task.dueOn}` : "No due date"}</span>{task.description && <p>{task.description}</p>}</li>)}</ol> : <p>No tasks suggested.</p>}
      {runState.projectId && runState.projectName && output.tasks.length > 0 && <TaskBatchEditor key={runState.runId} runId={runState.runId} projectId={runState.projectId} projectName={runState.projectName} tasks={output.tasks} />}
    </section>
    <SavePlan runId={runState.runId} output={output} />
    <p className="assistant-save-help">This is a recommendation, not evidence that the outcomes or plan have been executed.</p>
  </section>;
}

export function PlanningWorkspace({ initialIdempotencyKey, projects, projectsError }: { initialIdempotencyKey: string; projects: ProjectOption[]; projectsError: string | null }) {
  const [previewState, previewAction, previewPending] = useActionState(previewPlanningAction, { preview: null, error: null } as { preview: Preview; error: string | null });
  const [runState, runAction, runPending] = useActionState(runPlanningAction, { output: null, runId: null, projectId: null, projectName: null, error: null, idempotencyKey: initialIdempotencyKey });
  const preview = previewState.preview;
  return <section className="assistant-workspace" aria-labelledby="planning-title">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · AI WORKSPACE</p><h1 id="planning-title">Planning Agent</h1><p className="crm-subheading">Turn a goal into measurable outcomes, practical phases, risks, and optional project tasks.</p></div></header>
    <div className="assistant-provider-notice" role="note"><strong>Provider data notice</strong><p>After confirmation, the displayed goal, your optional context, and—if selected—a limited project summary with task and milestone titles/status/dates are sent to the configured provider/model. AgencyOS excludes client identity, project descriptions, CRM, finance, workflow data, and saved research. Supplied text and project fields are treated as untrusted data. No tasks are created without a separate final approval.</p></div>
    {!preview && <form action={previewAction} className="assistant-form">
      <input type="hidden" name="idempotencyKey" value={runState.idempotencyKey} />
      <label htmlFor="planning-goal">Goal</label><textarea id="planning-goal" name="goal" rows={3} maxLength={3000} required placeholder="What outcome do you want to achieve?" />
      <label htmlFor="planning-context">Context <span>(optional · up to 4,000 characters)</span></label><textarea id="planning-context" name="context" rows={4} maxLength={4000} placeholder="Add only details needed for the plan. Avoid credentials or payment information." />
      <label htmlFor="planning-project">Project context <span>(optional)</span></label>
      <select id="planning-project" name="projectId" defaultValue=""><option value="">No project context</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name} · {project.status.replaceAll("_", " ")}</option>)}</select>
      {projectsError && <p role="status" className="assistant-save-help">{projectsError} You can still create a plan without project context.</p>}
      <p className="assistant-save-help">Selected project fields are limited to its name/status/dates, up to 30 milestone summaries, and up to 50 task summaries.</p>
      <label className="assistant-consent"><input type="checkbox" name="providerNotice" value="true" required /><span>I understand that the exact request shown in the next step will be sent to the configured AI provider only after I confirm.</span></label>
      {previewState.error && <p role="alert" className="assistant-error">{previewState.error}</p>}
      <button className="crm-button primary" type="submit" disabled={previewPending}>{previewPending ? "Preparing review…" : "Review request before planning"}</button>
    </form>}
    {preview && <section className="assistant-preview client-panel" aria-labelledby="planning-preview-title">
      <div className="client-panel-heading"><div><p className="client-eyebrow">NO PROVIDER CALL YET</p><h2 id="planning-preview-title">Review exact request</h2></div><span>{preview.provider} · {preview.model}</span></div>
      <p className="assistant-save-help">Per-run cap: ${preview.maxRunCostUsd.toFixed(2)} · input/output token ceilings: {preview.maxInputTokens}/{preview.maxOutputTokens} · timeout {preview.timeoutMs} ms.</p>
      <h3 className="assistant-preview-label">Fixed planning instructions</h3><pre className="assistant-payload-preview">{preview.system}</pre>
      <h3 className="assistant-preview-label">Exact serialized provider input</h3><pre className="assistant-payload-preview">{preview.input}</pre>
      <form action={runAction} className="assistant-confirm-form">
        <input type="hidden" name="goal" value={preview.goal} /><input type="hidden" name="context" value={preview.context} /><input type="hidden" name="projectId" value={preview.projectId ?? ""} />
        <input type="hidden" name="idempotencyKey" value={preview.idempotencyKey} /><input type="hidden" name="providerNotice" value="true" /><input type="hidden" name="reviewDigest" value={preview.digest} />
        <label className="assistant-consent"><input type="checkbox" name="reviewConfirmed" value="true" required /><span>I reviewed the exact request and want to send it to {preview.provider} · {preview.model} now.</span></label>
        {runState.error && <p role="alert" className="assistant-error">{runState.error}</p>}
        <div className="assistant-preview-actions"><button className="crm-button primary" type="submit" disabled={runPending}>{runPending ? "Creating plan…" : "Confirm and plan"}</button><a className="crm-button" href="/planning">Edit request</a></div>
      </form>
    </section>}
    <PlanningResult runState={runState} />
  </section>;
}
