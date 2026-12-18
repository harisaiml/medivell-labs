"use client";

import { useActionState } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import { deleteWorkflowAssetAction } from "../hub-actions";
import type { WorkflowAsset } from "../hub-domain";

function sizeLabel(value: number) { return value < 1_000_000 ? `${Math.max(1, Math.round(value / 1000))} KB` : `${(value / 1_000_000).toFixed(1)} MB`; }

export function WorkflowAssetCard({ asset }: { asset: WorkflowAsset }) {
  const [state, action, pending] = useActionState(deleteWorkflowAssetAction, initialFormActionState);
  return <article className="workflow-asset-card">
    <div className="workflow-asset-icon" aria-hidden="true">{asset.file_format === "json" ? "{ }" : asset.file_format.toUpperCase()}</div>
    <div className="workflow-asset-main"><div className="workflow-asset-heading"><div><h3>{asset.display_name}</h3><span className="workflow-asset-meta">{asset.platform} · {asset.file_format.toUpperCase()} · {sizeLabel(asset.size_bytes)}</span></div><time dateTime={asset.created_at}>{new Date(asset.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time></div>
      {asset.description && <p>{asset.description}</p>}<span className="workflow-asset-filename">{asset.original_filename}</span>
      <div className="workflow-asset-actions"><a className="crm-button" href={`/automations/files/${asset.id}`}>Download file</a>
        <form action={action} onSubmit={(event) => { if (!window.confirm(`Remove “${asset.display_name}” and its stored file?`)) event.preventDefault(); }}><input type="hidden" name="id" value={asset.id} /><button className="workflow-text-button danger" disabled={pending}>{pending ? "Removing…" : "Remove"}</button></form>
      </div>
      {state.error && <p className="workflow-inline-error" role="alert">{state.error}</p>}
    </div>
  </article>;
}
