"use client";

import { useActionState, useEffect, useRef } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import {
  addActivityAction, addFollowUpAction, completeFollowUpAction, createDealAction,
  createLeadAction, updateDealStageAction, updateLeadAction,
  updateLeadStatusAction,
} from "../actions";
import {
  activityKinds, currencies, dealStages, dealStageLabels, leadStatuses, leadStatusLabels,
} from "../domain";
import type { DealStage, LeadStatus } from "../domain";
import type { Database } from "@/lib/supabase/database.types";

type Lead = Database["public"]["Tables"]["leads"]["Row"];
type Contact = Database["public"]["Tables"]["contacts"]["Row"];

function ActionMessage({ state }: { state: { error: string | null; success: string | null } }) {
  if (state.error) return <p className="crm-form-message error" role="alert">{state.error}</p>;
  if (state.success) return <p className="crm-form-message success" aria-live="polite">{state.success}</p>;
  return null;
}

function LeadFields({ lead, contact }: { lead?: Lead; contact?: Contact }) {
  return (
    <div className="crm-form-grid">
      <label className="crm-field"><span>Company *</span><input name="companyName" required minLength={2} maxLength={160} defaultValue={lead?.company_name ?? ""} /></label>
      <label className="crm-field"><span>Contact name *</span><input name="contactName" required minLength={2} maxLength={120} defaultValue={contact?.name ?? ""} /></label>
      <label className="crm-field"><span>Contact email</span><input name="contactEmail" type="email" maxLength={254} defaultValue={contact?.email ?? ""} /></label>
      <label className="crm-field"><span>Phone</span><input name="contactPhone" type="tel" maxLength={40} defaultValue={contact?.phone ?? ""} /></label>
      <label className="crm-field"><span>Website</span><input name="website" type="url" placeholder="https://" defaultValue={lead?.website ?? ""} /></label>
      <label className="crm-field"><span>Industry</span><input name="industry" maxLength={120} defaultValue={lead?.industry ?? ""} /></label>
      <label className="crm-field"><span>Country</span><input name="country" maxLength={100} defaultValue={lead?.country ?? ""} /></label>
      <label className="crm-field"><span>City / location</span><input name="location" maxLength={160} defaultValue={lead?.location ?? ""} /></label>
      <label className="crm-field"><span>Lead source</span><input name="leadSource" maxLength={100} placeholder="Referral, website…" defaultValue={lead?.lead_source ?? ""} /></label>
      <label className="crm-field"><span>Services needed</span><input name="servicesRequired" maxLength={1000} placeholder="Brand, website, growth" defaultValue={lead?.services_required.join(", ") ?? ""} /></label>
      <label className="crm-field"><span>Status</span><select name="leadStatus" defaultValue={lead?.status ?? "new"}>{leadStatuses.map((status) => <option key={status} value={status}>{leadStatusLabels[status]}</option>)}</select></label>
      <label className="crm-field"><span>LinkedIn URL</span><input name="linkedinUrl" type="url" placeholder="https://" defaultValue={lead?.linkedin_url ?? ""} /></label>
      <label className="crm-field"><span>Instagram URL</span><input name="instagramUrl" type="url" placeholder="https://" defaultValue={lead?.instagram_url ?? ""} /></label>
      <label className="crm-field"><span>Other social URL</span><input name="otherSocialUrl" type="url" placeholder="https://" defaultValue={lead?.other_social_url ?? ""} /></label>
      <label className="crm-field full"><span>Notes</span><textarea name="notes" maxLength={5000} rows={3} defaultValue={lead?.notes ?? ""} /></label>
    </div>
  );
}

export function LeadForm({ lead, contact }: { lead?: Lead; contact?: Contact }) {
  const [state, action, pending] = useActionState(lead ? updateLeadAction : createLeadAction, initialFormActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success) formRef.current?.reset(); }, [state]);
  return (
      <details className="crm-disclosure" data-row={lead ? "true" : undefined}>
      <summary>{lead ? "Edit lead" : "+ Add lead"}</summary>
      <form action={action} ref={formRef} className="crm-form">
        {lead && <input type="hidden" name="leadId" value={lead.id} />}
        <LeadFields lead={lead} contact={contact} />
        <ActionMessage state={state} />
        <button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : lead ? "Save changes" : "Create lead"}</button>
      </form>
    </details>
  );
}

export function LeadStatusForm({ leadId, status }: { leadId: string; status: LeadStatus }) {
  const [state, action, pending] = useActionState(updateLeadStatusAction, initialFormActionState);
  return <form action={action} className="inline-form"><input type="hidden" name="leadId" value={leadId} /><label className="sr-only" htmlFor={`lead-status-${leadId}`}>Lead status</label><select id={`lead-status-${leadId}`} name="leadStatus" defaultValue={status} disabled={pending} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{leadStatuses.map((item) => <option key={item} value={item}>{leadStatusLabels[item]}</option>)}</select><ActionMessage state={state} /></form>;
}

export function DealForm({ leads }: { leads: Lead[] }) {
  const [state, action, pending] = useActionState(createDealAction, initialFormActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success) formRef.current?.reset(); }, [state]);
  return (
    <details className="crm-disclosure">
      <summary>+ Add opportunity</summary>
      {leads.length === 0 ? <p className="crm-muted">Add a lead before creating an opportunity.</p> : (
        <form action={action} ref={formRef} className="crm-form">
          <div className="crm-form-grid">
            <label className="crm-field"><span>Lead *</span><select name="leadId" required defaultValue=""><option value="" disabled>Select a lead</option>{leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.company_name}</option>)}</select></label>
            <label className="crm-field"><span>Opportunity *</span><input name="title" required minLength={2} maxLength={160} placeholder="Website redesign" /></label>
            <label className="crm-field"><span>Estimated value *</span><input name="amount" type="number" min="0" step="0.01" required defaultValue="0" /></label>
            <label className="crm-field"><span>Currency</span><select name="currencyCode" defaultValue="PKR">{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></label>
            <label className="crm-field"><span>Expected close</span><input name="expectedCloseDate" type="date" /></label>
          </div>
          <ActionMessage state={state} />
          <button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Create opportunity"}</button>
        </form>
      )}
    </details>
  );
}

export function DealStageForm({ dealId, stage }: { dealId: string; stage: DealStage }) {
  const [state, action, pending] = useActionState(updateDealStageAction, initialFormActionState);
  return <form action={action} className="inline-form"><input type="hidden" name="dealId" value={dealId} /><label className="sr-only" htmlFor={`deal-stage-${dealId}`}>Move deal to stage</label><select id={`deal-stage-${dealId}`} name="stage" defaultValue={stage} disabled={pending} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{dealStages.map((item) => <option key={item} value={item}>{dealStageLabels[item]}</option>)}</select><ActionMessage state={state} /></form>;
}

export function LeadActivityForms({ leads }: { leads: Lead[] }) {
  const [activityState, activityAction, activityPending] = useActionState(addActivityAction, initialFormActionState);
  const [followUpState, followUpAction, followUpPending] = useActionState(addFollowUpAction, initialFormActionState);
  const activityRef = useRef<HTMLFormElement>(null);
  const followUpRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (activityState.success) activityRef.current?.reset(); }, [activityState]);
  useEffect(() => { if (followUpState.success) followUpRef.current?.reset(); }, [followUpState]);
  return (
    <section className="crm-panel">
      <div className="crm-panel-heading"><div><h2>Log a touchpoint</h2><p>Keep a short record of calls, emails, meetings, or notes.</p></div></div>
      <div className="crm-panel-body crm-two-forms">
        <form action={activityAction} ref={activityRef} className="crm-form">
          <strong>Record activity</strong>
          <label className="crm-field"><span>Lead</span><select name="leadId" required defaultValue=""><option value="" disabled>Select a lead</option>{leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.company_name}</option>)}</select></label>
          <label className="crm-field"><span>Type</span><select name="kind" defaultValue="note">{activityKinds.map((kind) => <option key={kind} value={kind}>{kind[0].toUpperCase()+kind.slice(1)}</option>)}</select></label>
          <label className="crm-field"><span>Summary</span><textarea name="summary" required minLength={2} maxLength={1500} rows={3} /></label>
          <ActionMessage state={activityState} />
          <button className="crm-button secondary" type="submit" disabled={activityPending || leads.length === 0}>{activityPending ? "Saving…" : "Save activity"}</button>
        </form>
        <form action={followUpAction} ref={followUpRef} className="crm-form">
          <strong>Schedule follow-up</strong>
          <label className="crm-field"><span>Lead</span><select name="leadId" required defaultValue=""><option value="" disabled>Select a lead</option>{leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.company_name}</option>)}</select></label>
          <label className="crm-field"><span>Date and time (your local time)</span><input type="datetime-local" required onChange={(event) => { const value = event.currentTarget.value; const isoInput = event.currentTarget.form?.elements.namedItem("dueAt") as HTMLInputElement | null; if (isoInput) isoInput.value = value ? new Date(value).toISOString() : ""; }} /></label>
          <input type="hidden" name="dueAt" />
          <label className="crm-field"><span>Reminder note</span><input name="note" required minLength={2} maxLength={1000} placeholder="Follow up on proposal" /></label>
          <ActionMessage state={followUpState} />
          <button className="crm-button secondary" type="submit" disabled={followUpPending || leads.length === 0}>{followUpPending ? "Saving…" : "Schedule reminder"}</button>
        </form>
      </div>
    </section>
  );
}

export function CompleteFollowUpForm({ followUpId }: { followUpId: string }) {
  const [state, action, pending] = useActionState(completeFollowUpAction, initialFormActionState);
  return <form action={action} className="inline-form"><input type="hidden" name="followUpId" value={followUpId} /><button className="crm-button secondary compact" type="submit" disabled={pending}>{pending ? "Saving…" : "Mark done"}</button>{state.error && <ActionMessage state={state} />}</form>;
}
