export function ModuleLanding({ title, description, next }: { title: string; description: string; next: string }) {
  return (
    <section className="module-landing">
      <p className="eyebrow">AGENCY WORKSPACE</p>
      <h1>{title}</h1>
      <p className="page-description">{description}</p>
      <div className="module-empty-state">
        <span className="empty-icon" aria-hidden="true">✳</span>
        <h2>Foundation ready</h2>
        <p>{next}</p>
        <span className="badge">Planned feature</span>
      </div>
    </section>
  );
}
