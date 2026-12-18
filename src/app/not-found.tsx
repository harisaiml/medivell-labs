import Link from "next/link";

export default function NotFound() {
  return <main className="app-feedback-screen">
    <section className="setup-card app-feedback-card" aria-labelledby="not-found-title">
      <p className="app-feedback-kicker">MEDIVELL LABS · AGENCYOS</p>
      <p className="app-feedback-code">404 / NOT FOUND</p>
      <h1 id="not-found-title">This page isn’t here.</h1>
      <p>The address may be outdated, or the item may have been removed.</p>
      <Link className="crm-button primary" href="/">Return to AgencyOS</Link>
    </section>
  </main>;
}
