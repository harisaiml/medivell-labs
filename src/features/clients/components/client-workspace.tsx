import Link from "next/link";
import { clientStatusLabels, safeExternalUrl } from "../domain";
import type { loadClientsWorkspace } from "../queries";
import { ConvertDealForm } from "./forms";

type Props = Awaited<ReturnType<typeof loadClientsWorkspace>>;

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" });
}

function formatMoney(value: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value); }
  catch { return `${value.toLocaleString()} ${currency}`; }
}

export function ClientWorkspace({ clients, wonDeals, onboardingCounts, count, page, pageSize, query, status, error }: Props) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  const pageUrl = (nextPage: number) => {
    const search = new URLSearchParams(params);
    search.set("page", String(nextPage));
    return `/clients?${search.toString()}`;
  };
  const onboardingCount = clients.filter((client) => client.status === "onboarding").length;

  return (
    <section className="client-workspace" aria-labelledby="clients-title">
      <header className="client-page-heading">
        <div><p className="client-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="clients-title">Client management</h1><p>Turn signed work into a thoughtful, organized start.</p></div>
        <a href="#won-deals" className="crm-button primary">Start onboarding <span aria-hidden="true">↗</span></a>
      </header>

      <div className="client-metrics" aria-label="Client overview">
        <article><span>Clients</span><strong>{count.toLocaleString()}</strong><small>Matching records</small></article>
        <article><span>Onboarding</span><strong>{onboardingCount.toLocaleString()}</strong><small>On this page</small></article>
        <article><span>Won deals to convert</span><strong>{wonDeals.length.toLocaleString()}</strong><small>Ready for a client handoff</small></article>
      </div>

      {error && <p className="client-error" role="alert">{error}</p>}

      <section className="client-panel" aria-labelledby="client-list-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">ACCOUNTS</p><h2 id="client-list-title">Your clients</h2></div><span>{count.toLocaleString()} records</span></div>
        <form className="client-filters" method="get" action="/clients">
          <label><span className="client-sr-only">Search clients by company</span><input name="q" type="search" placeholder="Search company name…" defaultValue={query} maxLength={80} /></label>
          <label><span className="client-sr-only">Filter by status</span><select name="status" defaultValue={status ?? ""}><option value="">All statuses</option><option value="onboarding">Onboarding</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select></label>
          <button className="crm-button secondary" type="submit">Apply filters</button>
          {(query || status) && <Link className="crm-clear-link" href="/clients">Clear</Link>}
        </form>
        {clients.length === 0 ? <div className="client-empty">{count === 0 ? "No clients yet. Convert a won deal below to start onboarding." : "No clients match these filters."}</div> : (
          <div className="crm-table-scroll"><table className="crm-table client-table"><thead><tr><th>Company</th><th>Primary contact</th><th>Status</th><th>Onboarding</th><th>Started</th></tr></thead>
            <tbody>{clients.map((client) => {
              const progress = onboardingCounts[client.id] ?? { complete: 0, total: 0 };
              const website = safeExternalUrl(client.website);
              return <tr key={client.id}>
                <td><Link className="client-company-link" href={`/clients/${client.id}`}>{client.company_name}</Link>{website && <a className="client-website" href={website} target="_blank" rel="noreferrer">Website ↗</a>}</td>
                <td>{client.primary_contact_name}<span className="client-contact-meta">{client.primary_contact_email ?? client.primary_contact_phone ?? "No email or phone"}</span></td>
                <td><span className={`client-status status-${client.status}`}>{clientStatusLabels[client.status]}</span></td>
                <td><span className="client-progress-text">{progress.complete} / {progress.total} complete</span><span className="client-progress-track"><span style={{ width: `${progress.total ? (progress.complete / progress.total) * 100 : 0}%` }} /></span></td>
                <td>{formatDate(client.started_on)}</td>
              </tr>;
            })}</tbody></table></div>
        )}
        <footer className="crm-pagination"><span>Page {page} of {totalPages}</span><div><Link href={pageUrl(Math.max(1, page - 1))} aria-disabled={page <= 1} className={page <= 1 ? "disabled" : ""}>Previous</Link><Link href={pageUrl(Math.min(totalPages, page + 1))} aria-disabled={page >= totalPages} className={page >= totalPages ? "disabled" : ""}>Next</Link></div></footer>
      </section>

      <section className="client-panel won-deals-panel" id="won-deals" aria-labelledby="won-deals-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">SALES HANDOFF</p><h2 id="won-deals-title">Won deals ready for onboarding</h2></div><span>{wonDeals.length} ready</span></div>
        {wonDeals.length === 0 ? <div className="client-empty">When a deal is marked won in Sales CRM, it will appear here.</div> : (
          <div className="crm-table-scroll"><table className="crm-table client-table"><thead><tr><th>Company</th><th>Primary contact</th><th>Opportunity</th><th>Value</th><th>Next step</th></tr></thead>
            <tbody>{wonDeals.map(({ deal, lead, contact }) => <tr key={deal.id}>
              <td><strong>{lead.company_name}</strong><span className="client-contact-meta">{lead.industry ?? "Company"}</span></td>
              <td>{contact.name}<span className="client-contact-meta">{contact.email ?? contact.phone ?? "No email or phone"}</span></td>
              <td>{deal.title}</td><td>{formatMoney(Number(deal.amount), deal.currency_code)}</td><td><ConvertDealForm dealId={deal.id} /></td>
            </tr>)}</tbody></table></div>
        )}
      </section>
    </section>
  );
}
