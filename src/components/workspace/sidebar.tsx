import Link from "next/link";
import { modules } from "@/features/workspace/modules";

export function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Workspace navigation">
      <Link className="brand" href="/dashboard" aria-label="Medivell Labs AgencyOS overview">
        <span className="brand-mark" aria-hidden="true">M</span>
        <span><strong>Medivell Labs</strong><small>AgencyOS workspace</small></span>
      </Link>
      <p className="nav-caption">WORKSPACE</p>
      <nav className="nav-list">
        {modules.map((item) => (
          <Link className="nav-link" href={item.href} key={item.href}>
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-note"><span className="status-dot" />Private · owner access only</div>
    </aside>
  );
}
