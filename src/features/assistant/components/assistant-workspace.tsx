"use client";

import { useActionState } from "react";
import { runAssistantAction, saveAssistantArtifactAction } from "../actions";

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

export function AssistantWorkspace({ initialIdempotencyKey }: { initialIdempotencyKey: string }) {
  const [state, action, pending] = useActionState(runAssistantAction, { answer: null, runId: null, error: null, idempotencyKey: initialIdempotencyKey });

  return <section className="assistant-workspace" aria-labelledby="assistant-title">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · AI WORKSPACE</p><h1 id="assistant-title">Personal assistant</h1><p className="crm-subheading">Ask a question using only the context you provide. No AgencyOS records or external sources are included.</p></div></header>
    <div className="assistant-provider-notice" role="note"><strong>Provider data notice</strong><p>When you run this request, your question and supplied context are sent to the provider selected in AI settings for processing. Do not include credentials, payment details, or sensitive client data.</p></div>
    <form action={action} className="assistant-form">
      <input type="hidden" name="idempotencyKey" value={state.idempotencyKey} />
      <label htmlFor="assistant-question">Question</label><textarea id="assistant-question" name="question" rows={4} maxLength={4000} required placeholder="What would you like help thinking through?" />
      <label htmlFor="assistant-context">Context <span>(optional, up to 8,000 characters)</span></label><textarea id="assistant-context" name="context" rows={6} maxLength={8000} placeholder="Add only the details needed to answer." />
      <label className="assistant-consent"><input type="checkbox" name="providerNotice" value="true" required /><span>I understand this text will be sent to my configured AI provider when I run it.</span></label>
      {state.error && <p role="alert" className="assistant-error">{state.error}</p>}
      <button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Thinking…" : "Run assistant"}</button>
    </form>
    {state.answer && state.runId && <section className="assistant-answer client-panel" aria-labelledby="assistant-answer-title"><div className="client-panel-heading"><div><p className="client-eyebrow">RESPONSE</p><h2 id="assistant-answer-title">Assistant answer</h2></div></div><p className="assistant-answer-text">{state.answer}</p><SaveAnswer runId={state.runId} answer={state.answer} /></section>}
  </section>;
}
