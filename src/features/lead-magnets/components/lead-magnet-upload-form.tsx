"use client";

import { useActionState, useEffect, useRef } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import { leadMagnetAccept } from "../domain";
import { uploadLeadMagnetAction } from "../actions";

export function LeadMagnetUploadForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(uploadLeadMagnetAction, initialFormActionState);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return <form ref={formRef} className="lead-magnet-form" action={action}>
    <label><span>Title</span><input name="title" required maxLength={140} placeholder="e.g. Healthcare growth playbook" /></label>
    <label><span>Document</span><input name="file" type="file" required accept={leadMagnetAccept} /><small>PDF, Office/OpenDocument files, text, CSV, JSON/YAML, HTML, or common images · max 20 MB</small></label>
    <label className="lead-magnet-description"><span>Description <small>(optional)</small></span><textarea name="description" maxLength={2000} rows={3} placeholder="What is this resource and who is it for?" /></label>
    <div className="lead-magnet-form-footer"><p>Files are private to your owner account and download as attachments. AgencyOS does not publish or execute them.</p><button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Add Lead Magnet"}</button></div>
    {state.error && <p className="lead-magnet-message error" role="alert">{state.error}</p>}
    {state.success && <p className="lead-magnet-message success" aria-live="polite">{state.success}</p>}
  </form>;
}
