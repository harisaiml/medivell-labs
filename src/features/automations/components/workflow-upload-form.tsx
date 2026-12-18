"use client";

import { useActionState, useEffect, useRef } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import { uploadWorkflowAssetAction } from "../hub-actions";

export function WorkflowUploadForm() {
  const [state, action, pending] = useActionState(uploadWorkflowAssetAction, initialFormActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success) formRef.current?.reset(); }, [state.success]);
  return <form ref={formRef} className="workflow-upload-form" action={action}>
    <div className="workflow-upload-fields">
      <label><span>Display name</span><input name="displayName" required maxLength={140} placeholder="Lead qualification v1" /></label>
      <label><span>Platform</span><select name="platform" defaultValue="n8n"><option value="n8n">n8n</option><option value="make">Make</option><option value="zapier">Zapier</option><option value="other">Other</option></select></label>
      <label className="workflow-upload-file"><span>Workflow export</span><input name="file" type="file" required accept=".json,.yaml,.yml,.md,.txt,application/json,application/yaml,text/yaml,text/markdown,text/plain" /><small>JSON, YAML, Markdown, or text · max 2 MB</small></label>
      <label className="workflow-upload-description"><span>Description <small>(optional)</small></span><input name="description" maxLength={2000} placeholder="What does this workflow do?" /></label>
    </div>
    <div className="workflow-upload-footer"><p>Files stay private in Supabase Storage. They are stored as reference files and never executed.</p><button className="crm-button primary" disabled={pending}>{pending ? "Uploading…" : "Save workflow"}</button></div>
    {state.error && <p className="client-error" role="alert">{state.error}</p>}
    {state.success && <p className="workflow-form-message" role="status">{state.success}</p>}
  </form>;
}
