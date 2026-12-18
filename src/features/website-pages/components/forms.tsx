"use client";

import { useActionState } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import {
  archiveWebsitePageAction, createWebsitePageAction, updateWebsitePageAction,
} from "../actions";
import { websitePageStatuses, websitePageStatusLabels, websitePageTypes, websitePageTypeLabels } from "../domain";
import type { Database } from "@/lib/supabase/database.types";

type Page = Database["public"]["Tables"]["website_pages"]["Row"];
type FormValues = Pick<Page, "name" | "url" | "page_type" | "status" | "campaign" | "notes" | "last_reviewed_on">;

function Message({ state }: { state: { error: string | null; success: string | null } }) {
  if (state.error) return <p className="website-form-message error" role="alert">{state.error}</p>;
  if (state.success) return <p className="website-form-message success" role="status">{state.success}</p>;
  return null;
}

export function WebsitePageForm({ page }: { page?: Page }) {
  const [state, action, pending] = useActionState(page ? updateWebsitePageAction : createWebsitePageAction, initialFormActionState);
  const values: FormValues = page ?? { name: "", url: "", page_type: "website", status: "draft", campaign: null, notes: null, last_reviewed_on: null };
  return <form className="website-page-form" action={action}>
    {page && <input type="hidden" name="id" value={page.id} />}
    <div className="website-form-grid">
      <label className="website-field"><span>Page name</span><input name="name" required minLength={2} maxLength={120} defaultValue={values.name} placeholder="Agency homepage" /></label>
      <label className="website-field"><span>Page URL</span><input name="url" type="url" required maxLength={2048} defaultValue={values.url} placeholder="https://example.com" /></label>
      <label className="website-field"><span>Page type</span><select name="pageType" defaultValue={values.page_type}>{websitePageTypes.map((type) => <option key={type} value={type}>{websitePageTypeLabels[type]}</option>)}</select></label>
      <label className="website-field"><span>Status</span><select name="status" defaultValue={values.status}>{websitePageStatuses.map((status) => <option key={status} value={status}>{websitePageStatusLabels[status]}</option>)}</select></label>
      <label className="website-field"><span>Campaign or source <small>Optional</small></span><input name="campaign" maxLength={100} defaultValue={values.campaign ?? ""} placeholder="Spring launch" /></label>
      <label className="website-field"><span>Last reviewed <small>Optional</small></span><input name="lastReviewedOn" type="date" defaultValue={values.last_reviewed_on ?? ""} /></label>
      <label className="website-field website-field-full"><span>Notes <small>Optional</small></span><textarea name="notes" rows={3} maxLength={2000} defaultValue={values.notes ?? ""} placeholder="Content to refresh, owner reminders, or campaign context" /></label>
    </div>
    <div className="website-form-footer"><Message state={state} /><button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : page ? "Save changes" : "Add page"}</button></div>
  </form>;
}

export function ArchiveWebsitePageForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(archiveWebsitePageAction, initialFormActionState);
  return <form action={action} className="website-archive-form"><input type="hidden" name="id" value={id} /><button className="crm-button compact" type="submit" disabled={pending}>{pending ? "Archiving…" : "Archive"}</button><Message state={state} /></form>;
}
