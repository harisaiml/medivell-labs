"use client";

import { useActionState, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { initialFormActionState, type FormActionState } from "@/lib/form-action-state";
import { deleteSalesEntryAction, saveSalesEntryAction, saveSalesLabelAction } from "../actions";
import { documentAccept, documentContentType, documentExtension, maxDocumentBytes, salesTypes, type SalesEntry, type SalesLabel } from "../domain";

function Feedback({ state }: { state: FormActionState }) {
  return state.error ? <p role="alert" className="sales-feedback error">{state.error}</p>
    : state.success ? <p role="status" className="sales-feedback">{state.success}</p> : null;
}

function EntryForm({ entry, labels }: { entry?: SalesEntry; labels: SalesLabel[] }) {
  const [mode, setMode] = useState<"link" | "file">(entry && !entry.url ? "file" : "link");
  const [state, action, pending] = useActionState(async (_previous: FormActionState, data: FormData) => {
    if (!entry && mode === "file") {
      const file = data.get("file");
      if (!(file instanceof File) || !file.size || file.size > maxDocumentBytes) return { error: "Choose a non-empty document up to 20 MB.", success: null };
      const extension = documentExtension(file.name);
      if (!extension) return { error: "Choose a supported document.", success: null };
      const contentType = documentContentType(extension);
      if (file.type && file.type !== contentType && file.type !== "application/octet-stream" &&
        !(extension === "csv" && file.type === "application/vnd.ms-excel") &&
        !(extension === "rtf" && file.type === "text/rtf")) return { error: "The document type does not match its extension.", success: null };
      try {
        const db = createClient();
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (authError || !user) return { error: "Sign in again to continue.", success: null };
        const id = crypto.randomUUID();
        const path = `${user.id}/${id}/document.${extension}`;
        const upload = await db.storage.from("agency-sales-ops").upload(path, file, { upsert: false, contentType });
        if (upload.error) return { error: "Document upload failed. Try again.", success: null };
        data.delete("file");
        data.set("id", id);
        data.set("filename", file.name);
        data.set("mode", "file");
        const result = await saveSalesEntryAction(data);
        if (result.error) await db.storage.from("agency-sales-ops").remove([path]);
        return result;
      } catch { return { error: "Could not finish saving. Refresh and check the library before retrying.", success: null }; }
    }
    data.delete("file");
    if (entry) { data.set("id", entry.id); data.set("editing", "true"); }
    return saveSalesEntryAction(data);
  }, initialFormActionState);

  return <form action={action} className="sales-form">
    <label>Title<input name="title" required maxLength={140} defaultValue={entry?.title} placeholder="e.g. Discovery call VSL" /></label>
    <label>Type<select name="type" defaultValue={entry?.type ?? "Contract"}>{salesTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
    {!entry && <label>Source<select value={mode} onChange={(event) => setMode(event.target.value as "link" | "file")}><option value="link">Web link</option><option value="file">Upload document</option></select></label>}
    {mode === "link" ? <label>Link<input name="url" type="url" required maxLength={2048} defaultValue={entry?.url ?? ""} placeholder="https://loom.com/..." /></label>
      : !entry && <label>Document<input name="file" type="file" required accept={documentAccept} /><small>PDF, Office, text or CSV · up to 20 MB</small></label>}
    <label className="sales-wide">Notes<textarea name="notes" maxLength={2000} rows={3} defaultValue={entry?.notes ?? ""} placeholder="Add context or next steps" /></label>
    <fieldset className="sales-wide"><legend>Labels</legend>{labels.length ? <div className="sales-label-options">{labels.map((label) => <label key={label.id}><input type="checkbox" name="labelIds" value={label.id} defaultChecked={entry?.labelIds.includes(label.id)} />{label.name}</label>)}</div> : <small>Create labels below to organize entries.</small>}</fieldset>
    <div className="sales-wide"><button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : entry ? "Save changes" : "Add entry"}</button></div>
    <div className="sales-wide"><Feedback state={state} /></div>
  </form>;
}

function LabelForm({ label }: { label?: SalesLabel }) {
  const [state, action, pending] = useActionState(async (_previous: FormActionState, data: FormData) => {
    if (label) data.set("id", label.id);
    return saveSalesLabelAction(data);
  }, initialFormActionState);
  return <form action={action} className="sales-label-form">
    <label>{label ? "Label name" : "New label"}<input name="name" required maxLength={60} defaultValue={label?.name ?? ""} placeholder="e.g. Outreach" /></label>
    <button className="crm-button" disabled={pending}>{pending ? "Saving…" : label ? "Rename" : "Create label"}</button>
    <Feedback state={state} />
  </form>;
}

function EntryCard({ entry, labels }: { entry: SalesEntry; labels: SalesLabel[] }) {
  const [state, action, pending] = useActionState(async (_previous: FormActionState, data: FormData) => deleteSalesEntryAction(data), initialFormActionState);
  return <article className="sales-card">
    <div className="sales-card-head"><span className="sales-tag">{entry.type}</span><time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</time></div>
    <h3>{entry.title}</h3>
    {entry.notes && <p>{entry.notes}</p>}
    <div className="sales-label-options">{labels.filter((label) => entry.labelIds.includes(label.id)).map((label) => <span className="sales-tag" key={label.id}>{label.name}</span>)}</div>
    <div className="sales-card-actions">
      {entry.url ? <a className="crm-button" href={entry.url} target="_blank" rel="noopener noreferrer">Open link ↗</a>
        : <a className="crm-button" href={`/sales-ops/files/${entry.id}`}>Download document</a>}
      <form action={action} onSubmit={(event) => { if (!window.confirm("Remove this entry and its stored document?")) event.preventDefault(); }}>
        <input type="hidden" name="id" value={entry.id} /><button className="crm-button" disabled={pending}>{pending ? "Removing…" : "Remove"}</button>
      </form>
    </div>
    {entry.original_filename && <small>{entry.original_filename}</small>}
    <Feedback state={state} />
    <details><summary>Edit entry</summary><EntryForm entry={entry} labels={labels} /></details>
  </article>;
}

export function SalesOps({ entries, labels, error }: { entries: SalesEntry[]; labels: SalesLabel[]; error: string | null }) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [label, setLabel] = useState("");
  const filtered = useMemo(() => entries.filter((entry) => {
    const text = [entry.title, entry.notes, entry.type, entry.original_filename, entry.url, ...labels.filter((item) => entry.labelIds.includes(item.id)).map((item) => item.name)].join(" ").toLowerCase();
    return text.includes(search.trim().toLowerCase()) && (!type || entry.type === type) && (!label || entry.labelIds.includes(label));
  }), [entries, labels, search, type, label]);
  return <section className="sales-ops">
    <header className="crm-page-heading"><div><p className="crm-eyebrow">MEDIVELL LABS · OWNER LIBRARY</p><h1>VSL / Sales Ops</h1><p className="crm-subheading">Your contracts, sales videos and shared documents in one private library.</p></div><span className="badge">{entries.length} entries</span></header>
    {error && <p role="alert" className="client-error">{error}</p>}
    <section className="crm-panel"><div className="crm-panel-heading"><div><h2>Add an entry</h2><p>Save a private document or a Loom, Drive or other web link.</p></div></div><EntryForm labels={labels} /></section>
    <details className="sales-label-manager"><summary>Manage labels</summary><LabelForm />{labels.map((item) => <LabelForm key={item.id} label={item} />)}</details>
    <section className="sales-library"><h2>Saved essentials</h2>
      <div className="sales-filters">
        <label>Search<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search entries" /></label>
        <label>Type<select value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option>{salesTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Label<select value={label} onChange={(event) => setLabel(event.target.value)}><option value="">All labels</option>{labels.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      </div>
      {filtered.length ? <div className="sales-grid">{filtered.map((entry) => <EntryCard key={entry.id} entry={entry} labels={labels} />)}</div>
        : <div className="client-empty">{entries.length ? "No entries match these filters." : "Add your first contract, video or link above."}</div>}
      {entries.length === 200 && <p>Showing the 200 most recent entries.</p>}
    </section>
  </section>;
}
