import Link from "next/link";
import { clientStatusLabels, safeExternalUrl } from "../domain";
import type { loadClientDetail } from "../queries";
import { ClientStatusForm, OnboardingItemForm } from "./forms";

type Props = Awaited<ReturnType<typeof loadClientDetail>>;

function formatMoney(value: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value); }
  catch { return `${value.toLocaleString()} ${currency}`; }
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "long" });
}

export function ClientDetail({ client, deal, items, error }: Props) {
  if (!client) return <p className="client-error" role="alert">{error ?? "Client details are unavailable."}</p>;
  const completedCount = items.filter((item) => item.completed_at).length;
  const percent = items.length ? Math.round((completedCount / items.length) * 100) : 0;
  const website = safeExternalUrl(client.website);

  return (
    <section className="client-workspace" aria-labelledby="client-detail-title">
      <Link className="client-back-link" href="/clients">← All clients</Link>
      <header className="client-detail-heading">
        <div><p className="client-eyebrow">CLIENT ACCOUNT · SINCE {formatDate(client.started_on)}</p><h1 id="client-detail-title">{client.company_name}</h1><p>{client.primary_contact_name}{client.primary_contact_email ? ` · ${client.primary_contact_email}` : ""}{client.primary_contact_phone ? ` · ${client.primary_contact_phone}` : ""}</p></div>
        <div className="client-detail-status"><span className={`client-status status-${client.status}`}>{clientStatusLabels[client.status]}</span><ClientStatusForm clientId={client.id} status={client.status} /></div>
      </header>
      {error && <p className="client-error" role="alert">{error}</p>}

      <div className="client-metrics detail-metrics">
        <article><span>Onboarding progress</span><strong>{percent}%</strong><small>{completedCount} of {items.length} steps complete</small></article>
        <article><span>Won opportunity</span><strong className="client-deal-metric">{deal ? formatMoney(Number(deal.amount), deal.currency_code) : "—"}</strong><small>{deal?.title ?? "Linked deal unavailable"}</small></article>
        <article><span>Company website</span><strong className="client-website-metric">{website ? <a href={website} target="_blank" rel="noreferrer">Visit website ↗</a> : "—"}</strong><small>Captured from the original lead</small></article>
      </div>

      <section className="client-panel client-projects-link-panel" aria-label="Client project delivery">
        <div className="client-panel-heading"><div><p className="client-eyebrow">DELIVERY</p><h2>Project work</h2></div><Link className="crm-button secondary" href={`/projects?clientId=${encodeURIComponent(client.id)}`}>View client projects ↗</Link></div>
        <p className="client-empty">Create projects, milestones, and tasks for this client in the project workspace.</p>
      </section>

      <section className="client-panel client-checklist-panel" aria-labelledby="onboarding-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">A GREAT START</p><h2 id="onboarding-title">Onboarding checklist</h2></div><span>{completedCount} / {items.length} complete</span></div>
        <div className="client-progress-large" role="progressbar" aria-label="Onboarding progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%` }} /></div>
        {items.length ? <div className="client-checklist">{items.map((item) => <OnboardingItemForm key={item.id} clientId={client.id} itemId={item.id} completed={Boolean(item.completed_at)} title={item.title} />)}</div> : <p className="client-empty">No onboarding items are available for this client.</p>}
      </section>

      <section className="client-panel source-deal-panel" aria-labelledby="source-deal-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">SALES CONTEXT</p><h2 id="source-deal-title">Original won deal</h2></div></div>
        <div className="client-source-deal"><div><strong>{deal?.title ?? "Deal unavailable"}</strong><span>Linked from Sales CRM</span></div><strong>{deal ? formatMoney(Number(deal.amount), deal.currency_code) : "—"}</strong></div>
      </section>
    </section>
  );
}
