"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { modules } from "@/features/workspace/modules";
import { isWorkspaceRouteActive } from "@/features/workspace/navigation";

function NavigationIcon({ name }: { name: (typeof modules)[number]["icon"] }) {
  const common = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const, strokeWidth: 1.7 };
  switch (name) {
    case "sales-ops": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9 5 3-5 3z" /></svg>;
    case "overview": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>;
    case "crm": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5M8 10h5M10.5 7.5v5" /></svg>;
    case "lead-magnets": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M5 3.5h9l5 5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" /><path d="M14 3.5V9h5M8.5 13h7M8.5 16.5h7" /></svg>;
    case "clients": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a4.5 4.5 0 0 1 3.5 4.4" /></svg>;
    case "projects": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></svg>;
    case "finance": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M12 2v20M18 6H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6" /></svg>;
    case "website": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M7 6.5h.01M10 6.5h.01M8 13h3M8 16h8" /></svg>;
    case "workflows": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M4 12h5l2-7 4 14 2-7h3" /><circle cx="4" cy="12" r="1" /><circle cx="20" cy="12" r="1" /></svg>;
    case "assistant": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></svg>;
    case "research": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5M8 10.5h5M10.5 8v5" /></svg>;
    case "planning": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" /><path d="m3 7 2 2" /></svg>;
    case "lead-discovery": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5M8 10.5h5M10.5 8v5" /><path d="M17 4h4M19 2v4" /></svg>;
    case "analytics": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M3 3v18h18M7 15l4-4 3 2 6-7" /></svg>;
    case "settings": return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.3 1-1.4 2.4-1.6-.6a8 8 0 0 1-1.7 1l-.3 1.7h-2.8l-.3-1.7a8 8 0 0 1-1.7-1l-1.6.6L8 16.1l1.3-1a7 7 0 0 1 0-2l-1.3-1 1.4-2.4 1.6.6a8 8 0 0 1 1.7-1l.3-1.7h2.8l.3 1.7a8 8 0 0 1 1.7 1l1.6-.6 1.4 2.4-1.3 1a7 7 0 0 1-.1 1.9Z" /></svg>;
  }
}

export function Sidebar() {
  const pathname = usePathname();
  const groups = [...new Set(modules.map((item) => item.group))];
  return (
    <aside className="sidebar" aria-label="Workspace navigation">
      <Link className="brand" href="/dashboard" aria-label="Medivell Labs AgencyOS overview">
        <span className="brand-mark" aria-hidden="true">M<span>.</span></span>
        <span className="brand-copy"><strong>Medivell Labs</strong><small>AGENCY OPERATING SYSTEM</small></span>
      </Link>
      <nav className="nav-groups" aria-label="Main">
        {groups.map((group) => <div className="nav-group" key={group}>
          <p className="nav-caption">{group}</p>
          <div className="nav-list">{modules.filter((item) => item.group === group).map((item) => {
            const active = isWorkspaceRouteActive(pathname, item.href);
            return <Link className={`nav-link${active ? " active" : ""}`} href={item.href} key={item.href} aria-current={active ? "page" : undefined} aria-label={item.label} title={item.label}>
              <span className="nav-icon"><NavigationIcon name={item.icon} /></span><span className="nav-label">{item.label}</span>
              {(item.href === "/assistant" || item.href === "/research" || item.href === "/planning" || item.href === "/lead-discovery") && <span className="nav-beta">AI</span>}
            </Link>;
          })}</div>
        </div>)}
      </nav>
      <div className="sidebar-note"><span className="status-dot" /><span>PRIVATE WORKSPACE<small>Owner access only</small></span></div>
    </aside>
  );
}
