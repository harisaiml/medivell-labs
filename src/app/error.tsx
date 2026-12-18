"use client";

import Link from "next/link";

function referenceId(error: unknown) {
  if (typeof error !== "object" || error === null || !("digest" in error)) return null;
  return typeof error.digest === "string" ? error.digest : null;
}

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = referenceId(error);
  return <main className="app-feedback-screen">
    <section className="setup-card app-feedback-card" aria-labelledby="app-error-title" role="alert">
      <p className="app-feedback-kicker">MEDIVELL LABS · AGENCYOS</p>
      <p className="app-feedback-code">WORKSPACE ERROR</p>
      <h1 id="app-error-title">This view couldn’t load.</h1>
      <p>If you were saving a change, return to that area and check its status before submitting again.</p>
      {digest && <p className="app-error-reference">Reference <code>{digest}</code></p>}
      <div className="app-feedback-actions">
        <button className="crm-button primary" type="button" onClick={retry}>Try again</button>
        <Link className="crm-button" href="/">Return to AgencyOS</Link>
      </div>
    </section>
  </main>;
}
