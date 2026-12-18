"use client";

import { useActionState } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import { deleteWorkflowNoteAction, saveWorkflowNoteAction } from "../hub-actions";
import type { WorkflowNote } from "../hub-domain";

export function WorkflowNoteCard({ note }: { note: WorkflowNote }) {
  const [saveState, saveAction, saving] = useActionState(saveWorkflowNoteAction, initialFormActionState);
  const [deleteState, deleteAction, deleting] = useActionState(deleteWorkflowNoteAction, initialFormActionState);
  return <article className={`workflow-sticky workflow-sticky-${note.color}`}>
    <form action={saveAction} className="workflow-sticky-edit">
      <input type="hidden" name="id" value={note.id} />
      <label><span className="sr-only">Sticky note title</span><input name="title" defaultValue={note.title} maxLength={120} required /></label>
      <label><span className="sr-only">Sticky note body</span><textarea name="body" defaultValue={note.body} maxLength={5000} rows={5} /></label>
      <div className="workflow-sticky-footer"><label><span className="sr-only">Sticky note color</span><select name="color" defaultValue={note.color}><option value="lime">Lime</option><option value="violet">Violet</option><option value="blue">Blue</option><option value="pink">Pink</option><option value="amber">Amber</option><option value="neutral">Neutral</option></select></label><time dateTime={note.updated_at}>{new Date(note.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time><button className="workflow-text-button" disabled={saving}>{saving ? "Saving…" : "Save"}</button></div>
      {saveState.error && <p className="workflow-inline-error" role="alert">{saveState.error}</p>}
      {saveState.success && <p className="workflow-inline-status" role="status">{saveState.success}</p>}
    </form>
    <form action={deleteAction} className="workflow-sticky-delete" onSubmit={(event) => { if (!window.confirm("Delete this note?")) event.preventDefault(); }}>
      <input type="hidden" name="id" value={note.id} /><button aria-label={`Delete ${note.title}`} disabled={deleting}>{deleting ? "…" : "×"}</button>
      {deleteState.error && <p className="workflow-inline-error" role="alert">{deleteState.error}</p>}
    </form>
  </article>;
}
