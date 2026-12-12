import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";

export default function DashboardPage() {
  return (
    <ProtectedWorkspace>
      <section className="welcome-card">
        <p className="eyebrow">AGENCY OPERATING SYSTEM</p>
        <h1>Your workspace starts here.</h1>
        <p>Private foundation is connected. Choose the first feature to build next.</p>
      </section>
      <section aria-label="Agency overview" className="metric-grid">
        {["Active leads", "Deals in progress", "Monthly revenue", "Outstanding invoices"].map((label) => (
          <article className="metric-card" key={label}>
            <div className="metric-label">{label}</div><div className="metric-value">—</div>
            <div className="metric-note">Metrics appear when the related feature is connected.</div>
          </article>
        ))}
      </section>
      <div className="dashboard-grid">
        <section className="panel"><div className="panel-heading"><h2>Projects needing attention</h2><p>Delivery alerts appear here.</p></div><div className="panel-body"><span className="badge">No project data yet</span></div></section>
        <section className="panel"><div className="panel-heading"><h2>Today’s tasks</h2><p>Your next steps, in one list.</p></div><div className="panel-body"><span className="badge">No tasks yet</span></div></section>
      </div>
    </ProtectedWorkspace>
  );
}
