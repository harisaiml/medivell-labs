import Link from "next/link";
import type { loadWebsitePages } from "../queries";
import { isSafeWebsiteUrl, websitePageStatusLabels, websitePageTypeLabels } from "../domain";
import { ArchiveWebsitePageForm, WebsitePageForm } from "./forms";

type Props = Awaited<ReturnType<typeof loadWebsitePages>>;

function formatDate(value: string | null) {
  if (!value) return "Not reviewed";
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function WebsitePagesWorkspace({ pages, count, page, pageSize, query, status, type, error }: Props) {
  const pageParams = new URLSearchParams();
  if (query) pageParams.set("q", query);
  if (status) pageParams.set("status", status);
  if (type) pageParams.set("type", type);
  const pageUrl = (nextPage: number) => {
    const params = new URLSearchParams(pageParams);
    params.set("page", String(nextPage));
    return `/website-pages?${params.toString()}`;
  };
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return <section className="website-pages" aria-labelledby="website-pages-title">
    <header className="crm-page-heading website-pages-heading">
      <div><p className="crm-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="website-pages-title">Website &amp; Pages</h1><p className="crm-subheading">Keep externally hosted website and landing pages organized and current.</p></div>
      <details className="website-add-disclosure"><summary className="crm-button primary">＋ Add a page</summary><WebsitePageForm /></details>
    </header>
    {error && <p className="client-error" role="alert">{error}</p>}
    <section className="client-panel" aria-labelledby="website-pages-list-title">
      <div className="client-panel-heading"><div><p className="crm-eyebrow">PAGE TRACKER</p><h2 id="website-pages-list-title">Your pages</h2></div><span>{count.toLocaleString()} records</span></div>
      <form className="client-filters website-page-filters" method="get" action="/website-pages">
        <label><span className="client-sr-only">Search by page name</span><input name="q" type="search" placeholder="Search page names…" defaultValue={query} maxLength={100} /></label>
        <label><span className="client-sr-only">Filter by page type</span><select name="type" defaultValue={type ?? ""}><option value="">All page types</option><option value="website">Website page</option><option value="landing_page">Landing page</option></select></label>
        <label><span className="client-sr-only">Filter by status</span><select name="status" defaultValue={status ?? ""}><option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
        <button className="crm-button secondary" type="submit">Apply filters</button>
        {(query || type || status) && <Link className="crm-clear-link" href="/website-pages">Clear</Link>}
      </form>
      {pages.length === 0 ? <div className="client-empty">{count === 0 ? "No pages tracked yet. Add a website or landing page to keep its details close." : "No pages match these filters."}</div> : <div className="website-page-list">{pages.map((pageRecord) => {
        const safeUrl = isSafeWebsiteUrl(pageRecord.url) ? pageRecord.url : null;
        return <article className="website-page-card" key={pageRecord.id}>
          <div className="website-page-card-main">
            <div className="website-page-card-heading"><div><span className="website-page-type">{websitePageTypeLabels[pageRecord.page_type]}</span><h3>{pageRecord.name}</h3></div><span className={`website-page-status status-${pageRecord.status}`}>{websitePageStatusLabels[pageRecord.status]}</span></div>
            {safeUrl ? <a className="website-page-url" href={safeUrl} target="_blank" rel="noopener noreferrer">{safeUrl}<span aria-hidden="true"> ↗</span></a> : <span className="website-page-url invalid">Invalid URL</span>}
            <dl className="website-page-meta"><div><dt>Campaign / source</dt><dd>{pageRecord.campaign || "—"}</dd></div><div><dt>Last reviewed</dt><dd>{formatDate(pageRecord.last_reviewed_on)}</dd></div></dl>
            {pageRecord.notes && <p className="website-page-notes">{pageRecord.notes}</p>}
            <div className="website-page-actions"><details className="website-edit-disclosure"><summary className="crm-button compact">Edit details</summary><WebsitePageForm page={pageRecord} /></details>{pageRecord.status !== "archived" && <ArchiveWebsitePageForm id={pageRecord.id} />}</div>
          </div>
        </article>;
      })}</div>}
      <footer className="crm-pagination"><span>Page {page} of {totalPages}</span><div><Link href={pageUrl(Math.max(1, page - 1))} aria-disabled={page <= 1} className={page <= 1 ? "disabled" : ""}>Previous</Link><Link href={pageUrl(Math.min(totalPages, page + 1))} aria-disabled={page >= totalPages} className={page >= totalPages ? "disabled" : ""}>Next</Link></div></footer>
    </section>
  </section>;
}
