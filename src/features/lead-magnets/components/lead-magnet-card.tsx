"use client";

import { useActionState } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import type { LeadMagnet } from "../domain";
import { deleteLeadMagnetAction } from "../actions";

function fileSize(bytes: number) {
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1_000))} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export function LeadMagnetCard({ asset }: { asset: LeadMagnet }) {
  const [state, action, pending] = useActionState(deleteLeadMagnetAction, initialFormActionState);
  return <article className="lead-magnet-card">
    <div className="lead-magnet-filetype" aria-hidden="true">{asset.file_format.toUpperCase()}</div>
    <div className="lead-magnet-card-main">
      <div className="lead-magnet-card-heading"><h3>{asset.title}</h3><time dateTime={asset.created_at}>{new Date(asset.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</time></div>
      {asset.description && <p>{asset.description}</p>}
      <span className="lead-magnet-filename">{asset.original_filename} · {fileSize(asset.size_bytes)}</span>
      <div className="lead-magnet-actions">
        <a className="crm-button" href={`/lead-magnets/files/${asset.id}`}>Download file</a>
        <form action={action}><input type="hidden" name="id" value={asset.id} /><button className="crm-button" type="submit" disabled={pending}>{pending ? "Removing…" : "Remove"}</button></form>
      </div>
      {state.error && <p className="lead-magnet-message error" role="alert">{state.error}</p>}
      {state.success && <p className="lead-magnet-message success" aria-live="polite">{state.success}</p>}
    </div>
  </article>;
}
