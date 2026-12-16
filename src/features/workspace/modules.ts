export const modules = [
  { href: "/dashboard", label: "Overview", icon: "⌂" },
  { href: "/crm", label: "Sales CRM", icon: "◎" },
  { href: "/clients", label: "Clients", icon: "◉" },
  { href: "/projects", label: "Projects", icon: "▦" },
  { href: "/finance", label: "Finance", icon: "＄" },
  { href: "/automations", label: "AI Workflows", icon: "✳" },
  { href: "/assistant", label: "Assistant", icon: "✧" },
  { href: "/analytics", label: "Analytics", icon: "⌁" },
  { href: "/settings", label: "Settings", icon: "⚙" },
] as const;

export const modulePages: Record<string, { title: string; description: string; next: string }> = {
  clients: { title: "Client management", description: "Accounts, agreements, onboarding, and client history.", next: "Client records will connect won deals to onboarding and delivery." },
  projects: { title: "Project delivery", description: "Tasks, milestones, deadlines, and reusable project plans.", next: "Projects will link to client records and use owner-scoped data." },
  finance: { title: "Finance", description: "Invoices, manual payments, expenses, receivables, and profit.", next: "Money records will retain currency codes and avoid mixed-currency totals." },
  automations: { title: "AI Workflows", description: "Connect n8n workflows and review their activity.", next: "n8n executes approved workflows; AgencyOS stores connection metadata and run history." },
  analytics: { title: "Business intelligence", description: "Understand sales, delivery, revenue, and operating profit.", next: "Reports will use validated, owner-scoped database queries." },
  settings: { title: "Workspace settings", description: "Agency profile, currency, timezone, services, and integrations.", next: "Initial settings are private to the workspace owner." },
};
