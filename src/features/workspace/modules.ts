export const modules = [
  { href: "/dashboard", label: "Overview", icon: "overview", group: "Workspace" },
  { href: "/crm", label: "Sales CRM", icon: "crm", group: "Workspace" },
  { href: "/sales-ops", label: "VSL / Sales Ops", icon: "sales-ops", group: "Workspace" },
  { href: "/lead-magnets", label: "Lead Magnets", icon: "lead-magnets", group: "Workspace" },
  { href: "/clients", label: "Clients", icon: "clients", group: "Workspace" },
  { href: "/projects", label: "Projects", icon: "projects", group: "Workspace" },
  { href: "/finance", label: "Finance", icon: "finance", group: "Workspace" },
  { href: "/website-pages", label: "Website & Pages", icon: "website", group: "Workspace" },
  { href: "/automations", label: "AI Workflows", icon: "workflows", group: "Workspace" },
  { href: "/assistant", label: "Assistant", icon: "assistant", group: "Intelligence" },
  { href: "/research", label: "Research", icon: "research", group: "Intelligence" },
  { href: "/planning", label: "Planning Agent", icon: "planning", group: "Intelligence" },
  { href: "/lead-discovery", label: "Lead Discovery", icon: "lead-discovery", group: "Intelligence" },
  { href: "/analytics", label: "AI Usage", icon: "analytics", group: "Intelligence" },
  { href: "/business-analytics", label: "Business Analytics", icon: "analytics", group: "Intelligence" },
  { href: "/settings", label: "Settings", icon: "settings", group: "Workspace" },
] as const;

export const modulePages: Record<string, { title: string; description: string; next: string }> = {
  clients: { title: "Client management", description: "Accounts, agreements, onboarding, and client history.", next: "Client records will connect won deals to onboarding and delivery." },
  projects: { title: "Project delivery", description: "Tasks, milestones, deadlines, and reusable project plans.", next: "Projects will link to client records and use owner-scoped data." },
  finance: { title: "Finance", description: "Invoices, manual payments, expenses, receivables, and profit.", next: "Money records will retain currency codes and avoid mixed-currency totals." },
  automations: { title: "AI Workflows", description: "Connect n8n workflows and review their activity.", next: "n8n executes approved workflows; AgencyOS stores connection metadata and run history." },
  analytics: { title: "Business intelligence", description: "Understand sales, delivery, revenue, and operating profit.", next: "Reports will use validated, owner-scoped database queries." },
  settings: { title: "Workspace settings", description: "Agency profile, currency, timezone, services, and integrations.", next: "Initial settings are private to the workspace owner." },
};
