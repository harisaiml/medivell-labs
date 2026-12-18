"use client";

import { useActionState, useEffect, useRef } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import { saveWorkflowNoteAction } from "../hub-actions";

export function WorkflowNoteForm() {
  const [state, action, pending] = useActionState(saveWorkflowNoteAction, initialFormActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success) formRef.current?.reset(); }, [state.success]);
  return <form ref={formRef} className="workflow-note-form" action={action}>
    <label><span>Title</span><input name="title" required maxLength={120} placeholder="Idea title" /></label>
    <label><span>Note</span><textarea name="body" maxLength={5000} rows={3} placeholder="Capture an automation idea or next step…" /></label>
    <div className="workflow-note-form-footer"><label><span>Color</span><select name="color" defaultValue="lime"><option value="lime">Lime</option><option value="violet">Violet</option><option value="blue">Blue</option><option value="pink">Pink</option><option value="amber">Amber</option><option value="neutral">Neutral</option></select></label><button className="crm-button primary" disabled={pending}>{pending ? "Saving…" : "Add sticky note"}</button></div>
    {state.error && <p className="client-error" role="alert">{state.error}</p>}
    {state.success && <p className="workflow-form-message" role="status">{state.success}</p>}
  </form>;
}
