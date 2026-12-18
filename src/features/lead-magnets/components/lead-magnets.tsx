import type { LeadMagnet } from "../domain";
import { LeadMagnetCard } from "./lead-magnet-card";
import { LeadMagnetUploadForm } from "./lead-magnet-upload-form";

export function LeadMagnets({ leadMagnets, error }: { leadMagnets: LeadMagnet[]; error: string | null }) {
  return <section className="lead-magnets" aria-labelledby="lead-magnets-title">
    <header className="crm-page-heading">
      <div><p className="crm-eyebrow">MEDIVELL LABS · OWNER LIBRARY</p><h1 id="lead-magnets-title">Lead Magnets</h1><p className="crm-subheading">Keep guides, checklists, templates, and other resources ready for your campaigns.</p></div>
      <span className="badge">{leadMagnets.length} files</span>
    </header>
    {error && <p className="client-error" role="alert">{error}</p>}
    <section className="crm-panel lead-magnet-upload" aria-labelledby="lead-magnet-upload-title">
      <div className="crm-panel-heading"><div><h2 id="lead-magnet-upload-title">Add a document</h2><p>Upload private files for your own campaign and sales use.</p></div></div>
      <LeadMagnetUploadForm />
    </section>
    <section className="lead-magnet-library" aria-labelledby="lead-magnet-library-title">
      <div className="lead-magnet-section-heading"><div><p className="crm-eyebrow">PRIVATE DOCUMENT LIBRARY</p><h2 id="lead-magnet-library-title">Saved Lead Magnets</h2></div><span className="badge">Up to 200 items</span></div>
      {leadMagnets.length === 0 ? <div className="client-empty lead-magnet-empty"><strong>Your library is ready.</strong><span>Add a PDF, guide, worksheet, presentation, or other supported document above.</span></div> : <div className="lead-magnet-list">{leadMagnets.map((asset) => <LeadMagnetCard key={asset.id} asset={asset} />)}</div>}
    </section>
  </section>;
}
