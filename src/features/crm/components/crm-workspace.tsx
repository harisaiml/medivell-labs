"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DealForm, DealStageForm, LeadActivityForms, LeadForm, LeadStatusForm, CompleteFollowUpForm } from "./forms";
import { LeadImportForm } from "./lead-import-form";
import { dealStages, dealStageLabels, leadStatusLabels } from "../domain";
import type { Database } from "@/lib/supabase/database.types";

type Tables = Database["public"]["Tables"];
type Lead = Tables["leads"]["Row"];
type Contact = Tables["contacts"]["Row"];
type Deal = Tables["deals"]["Row"];
type Activity = Tables["activities"]["Row"];
type FollowUp = Tables["follow_ups"]["Row"];

type Props = {
  leads: Lead[]; contacts: Contact[]; deals: Deal[]; activities: Activity[]; followUps: FollowUp[];
  count: number; page: number; pageSize: number; query: string; status: string | null; source: string; error: string | null; now: number;
};
type Tab = "leads" | "pipeline" | "followups";

function requestCsvDownload(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

const leadStatusTone: Record<Lead["status"], string> = { new: "tone-neutral", working: "tone-blue", qualified: "tone-green", converted: "tone-green", disqualified: "tone-red" };
const stageTone: Record<Deal["stage"], string> = { new_lead: "tone-neutral", qualified: "tone-green", contacted: "tone-blue", interested: "tone-blue", meeting_booked: "tone-blue", proposal_sent: "tone-amber", negotiation: "tone-amber", won: "tone-green", lost: "tone-red" };

function formatMoney(amount: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); }
  catch { return `${amount.toLocaleString()} ${currency}`; }
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: value.includes("T") ? "short" : undefined });
}

export function CrmWorkspace(props: Props) {
  const [tab, setTab] = useState<Tab>("leads");
  const [pipelineMode, setPipelineMode] = useState<"board" | "table">("board");
  const [stageFilter, setStageFilter] = useState<Deal["stage"] | "">("");
  const contactsByLead = useMemo(() => new Map(props.contacts.filter((contact) => contact.is_primary).map((contact) => [contact.lead_id, contact])), [props.contacts]);
  const leadsById = useMemo(() => new Map(props.leads.map((lead) => [lead.id, lead])), [props.leads]);
  const openDeals = props.deals.filter((deal) => deal.stage !== "won" && deal.stage !== "lost");
  const pipelineDeals = stageFilter ? props.deals.filter((deal) => deal.stage === stageFilter) : props.deals;
  const sumsByCurrency = openDeals.reduce<Record<string, number>>((sums, deal) => {
    sums[deal.currency_code] = (sums[deal.currency_code] ?? 0) + Number(deal.amount);
    return sums;
  }, {});
  const followUpCount = props.followUps.filter((item) => !item.completed_at).length;
  const overdueCount = props.followUps.filter((item) => !item.completed_at && Date.parse(item.due_at) < props.now).length;
  const totalPages = Math.max(1, Math.ceil(props.count / props.pageSize));
  const params = new URLSearchParams();
  if (props.query) params.set("q", props.query);
  if (props.status) params.set("status", props.status);
  if (props.source) params.set("source", props.source);
  const pageLink = (page: number) => { const next = new URLSearchParams(params); next.set("page", String(page)); return `/crm?${next.toString()}`; };

  function selectTab(nextTab: Tab) { setTab(nextTab); }
  function onTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs: Tab[] = ["leads", "pipeline", "followups"];
    const currentIndex = tabs.indexOf(tab);
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (currentIndex + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    selectTab(tabs[nextIndex]);
    requestAnimationFrame(() => document.getElementById(`crm-tab-${tabs[nextIndex]}`)?.focus());
  }

  const tabLabels: Record<Tab, string> = { leads: "Leads", pipeline: "Sales pipeline", followups: "Activities & follow-ups" };
  return (
    <section className="crm-workspace" aria-labelledby="crm-title">
      <div className="crm-page-heading">
        <div><p className="crm-eyebrow">MEDIVELL LABS · AGENCYOS CRM</p><h1 id="crm-title">Sales CRM</h1><p className="crm-subheading">A clear view of every lead, deal, and next conversation.</p></div>
        <div className="crm-heading-actions"><LeadForm /><DealForm leads={props.leads} /></div>
      </div>

      <div className="crm-metrics">
        <article className="crm-metric"><span>Leads matching filters</span><strong>{props.count.toLocaleString()}</strong><small>{props.query || props.status || props.source ? "Current filtered results" : "Active lead records"}</small></article>
        <article className="crm-metric"><span>Open opportunities on this page</span><strong>{openDeals.length}</strong><small>{Object.entries(sumsByCurrency).length ? Object.entries(sumsByCurrency).map(([currency, amount]) => formatMoney(amount, currency)).join(" · ") : "No open deal value yet"}</small></article>
        <article className="crm-metric"><span>Follow-ups open</span><strong>{followUpCount}</strong><small>{overdueCount ? `${overdueCount} overdue` : "Nothing overdue"}</small></article>
      </div>

      <div className="crm-tabs" role="tablist" aria-label="CRM sections" onKeyDown={onTabKeyDown}>
        {(["leads", "pipeline", "followups"] as const).map((item) => <button key={item} id={`crm-tab-${item}`} type="button" role="tab" aria-selected={tab === item} aria-controls={`crm-panel-${item}`} tabIndex={tab === item ? 0 : -1} className={tab === item ? "active" : ""} onClick={() => selectTab(item)}>{tabLabels[item]}{item === "followups" && followUpCount > 0 && <span className="crm-tab-count">{followUpCount}</span>}</button>)}
      </div>

      {props.error && <p className="crm-load-error" role="alert">{props.error}</p>}

      {tab === "leads" && <section id="crm-panel-leads" role="tabpanel" aria-labelledby="crm-tab-leads" className="crm-panel">
        <div className="crm-panel-heading crm-lead-panel-heading"><div><h2>Lead database</h2><p>{props.count.toLocaleString()} records · page {props.page} of {totalPages}</p></div><LeadImportForm /><div className="crm-lead-actions"><button type="button" className="crm-button secondary" onClick={() => requestCsvDownload(`/crm/export?${params.toString()}`)} disabled={props.count === 0}>Export filtered CSV</button></div></div>
        <form className="crm-filters" method="get" action="/crm">
          <label className="crm-search-label"><span className="sr-only">Search leads</span><input type="search" name="q" maxLength={80} placeholder="Search companies, locations, notes…" defaultValue={props.query} /></label>
          <label className="sr-only" htmlFor="crm-status-filter">Filter by status</label><select id="crm-status-filter" name="status" defaultValue={props.status ?? ""}><option value="">All statuses</option><option value="new">New</option><option value="working">Working</option><option value="qualified">Qualified</option><option value="converted">Converted</option><option value="disqualified">Disqualified</option></select>
          <label className="sr-only" htmlFor="crm-source-filter">Filter by source</label><input id="crm-source-filter" name="source" placeholder="Source" maxLength={100} defaultValue={props.source} />
          <button className="crm-button secondary" type="submit">Apply filters</button>{(props.query || props.status || props.source) && <Link className="crm-clear-link" href="/crm">Clear</Link>}
        </form>
        {props.leads.length === 0 ? <div className="crm-empty">{props.error ? "CRM data is temporarily unavailable." : "No leads match these filters. Add a lead or adjust your search."}</div> : (
          <div className="crm-table-scroll"><table className="crm-table"><thead><tr><th scope="col">Company & contact</th><th scope="col">Service / industry</th><th scope="col">Source</th><th scope="col">Status</th><th scope="col">Next follow-up</th><th scope="col">Lead details</th></tr></thead><tbody>
            {props.leads.map((lead) => {
              const contact = contactsByLead.get(lead.id);
              const nextFollowUp = props.followUps.find((item) => item.lead_id === lead.id && !item.completed_at);
              return <tr key={lead.id}>
                <td><strong>{lead.company_name}</strong><div className="crm-contact-name">{contact?.name ?? "No contact"}</div>{contact?.email && <a className="crm-contact-email" href={`mailto:${contact.email}`}>{contact.email}</a>}</td>
                <td>{lead.services_required.join(", ") || <span className="crm-muted">—</span>}<div className="crm-contact-name">{lead.industry ?? ""}</div></td>
                <td>{lead.lead_source ?? <span className="crm-muted">—</span>}</td>
                <td><span className={`crm-status ${leadStatusTone[lead.status]}`}>{leadStatusLabels[lead.status]}</span><LeadStatusForm leadId={lead.id} status={lead.status} /></td>
                <td>{nextFollowUp ? <time dateTime={nextFollowUp.due_at} suppressHydrationWarning>{formatDate(nextFollowUp.due_at)}</time> : <span className="crm-muted">Not scheduled</span>}</td>
                <td><LeadForm lead={lead} contact={contact} /></td>
              </tr>;
            })}
          </tbody></table></div>
        )}
        <div className="crm-pagination"><span>Showing {props.leads.length} of {props.count}</span><div><Link aria-disabled={props.page <= 1} className={props.page <= 1 ? "disabled" : ""} href={pageLink(Math.max(1, props.page - 1))}>← Previous</Link><Link aria-disabled={props.page >= totalPages} className={props.page >= totalPages ? "disabled" : ""} href={pageLink(Math.min(totalPages, props.page + 1))}>Next →</Link></div></div>
      </section>}

      {tab === "pipeline" && <section id="crm-panel-pipeline" role="tabpanel" aria-labelledby="crm-tab-pipeline" className="crm-panel">
        <div className="crm-panel-heading"><div><h2>Sales pipeline</h2><p>Opportunities linked to these leads · change stage from any card or row.</p></div><div className="crm-pipeline-tools"><label><span className="sr-only">Filter pipeline stage</span><select value={stageFilter} onChange={(event) => setStageFilter(event.target.value as Deal["stage"] | "")}><option value="">All stages</option>{dealStages.map((stage) => <option key={stage} value={stage}>{dealStageLabels[stage]}</option>)}</select></label><div className="crm-view-switch" role="group" aria-label="Pipeline view"><button type="button" aria-pressed={pipelineMode === "board"} onClick={() => setPipelineMode("board")}>Board</button><button type="button" aria-pressed={pipelineMode === "table"} onClick={() => setPipelineMode("table")}>Table</button></div></div></div>
        {props.deals.length === 0 ? <div className="crm-empty">Add a lead, then create an opportunity to begin your pipeline.</div> : pipelineMode === "board" ? <div className="crm-board-scroll"><div className="crm-board">{dealStages.map((stage) => {
          const stageDeals = pipelineDeals.filter((deal) => deal.stage === stage);
          return <section key={stage} className="crm-stage-column" aria-labelledby={`stage-${stage}`}><div className="crm-stage-heading"><h3 id={`stage-${stage}`}>{dealStageLabels[stage]}</h3><span>{stageDeals.length}</span></div>{stageDeals.map((deal) => <article className="crm-deal-card" key={deal.id}><strong>{deal.title}</strong><span>{leadsById.get(deal.lead_id)?.company_name ?? "Lead"}</span><b>{formatMoney(Number(deal.amount), deal.currency_code)}</b><DealStageForm dealId={deal.id} stage={deal.stage} /></article>)}</section>;
        })}</div></div> : <div className="crm-table-scroll"><table className="crm-table"><thead><tr><th scope="col">Opportunity</th><th scope="col">Company</th><th scope="col">Value</th><th scope="col">Close date</th><th scope="col">Stage</th></tr></thead><tbody>{pipelineDeals.map((deal) => <tr key={deal.id}><td><strong>{deal.title}</strong></td><td>{leadsById.get(deal.lead_id)?.company_name ?? "Lead"}</td><td>{formatMoney(Number(deal.amount), deal.currency_code)}</td><td>{deal.expected_close_date ?? "—"}</td><td><span className={`crm-status ${stageTone[deal.stage]}`}>{dealStageLabels[deal.stage]}</span><DealStageForm dealId={deal.id} stage={deal.stage} /></td></tr>)}</tbody></table></div>}
      </section>}

      {tab === "followups" && <div id="crm-panel-followups" role="tabpanel" aria-labelledby="crm-tab-followups" className="crm-followup-grid">
        <section className="crm-panel"><div className="crm-panel-heading"><div><h2>Upcoming follow-ups</h2><p>Reminder times display in your local time zone.</p></div></div>{props.followUps.length === 0 ? <div className="crm-empty">No reminders yet. Add one from the form below.</div> : <div className="crm-followup-list">{props.followUps.map((item) => { const overdue = Date.parse(item.due_at) < props.now; return <article className={`crm-followup-row ${item.completed_at ? "completed" : ""}`} key={item.id}><span className={`crm-status ${item.completed_at ? "tone-neutral" : overdue ? "tone-red" : "tone-amber"}`}>{item.completed_at ? "Done" : overdue ? "Overdue" : "Upcoming"}</span><div className="crm-followup-copy"><strong>{leadsById.get(item.lead_id)?.company_name ?? "Lead"}</strong><p>{item.note}</p><time dateTime={item.due_at} suppressHydrationWarning>{formatDate(item.due_at)}</time></div>{!item.completed_at && <CompleteFollowUpForm followUpId={item.id} />}</article>; })}</div>}</section>
        <section className="crm-panel"><div className="crm-panel-heading"><div><h2>Activity history</h2><p>Latest calls, emails, meetings, and notes.</p></div></div>{props.activities.length === 0 ? <div className="crm-empty">No activity recorded yet.</div> : <div className="crm-followup-list">{props.activities.map((activity) => <article className="crm-activity-row" key={activity.id}><span className="crm-activity-icon" aria-hidden="true">{activity.kind === "call" ? "☎" : activity.kind === "email" ? "✉" : activity.kind === "meeting" ? "◷" : "✎"}</span><div><strong>{leadsById.get(activity.lead_id)?.company_name ?? "Lead"}</strong><p>{activity.summary}</p><time dateTime={activity.occurred_at} suppressHydrationWarning>{formatDate(activity.occurred_at)}</time></div><span className="crm-status tone-neutral">{activity.kind}</span></article>)}</div>}</section>
      </div>}

      {tab === "followups" && <LeadActivityForms leads={props.leads} />}
    </section>
  );
}
