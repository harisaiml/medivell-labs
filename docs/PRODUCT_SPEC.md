# AgencyOS product scope

Private workspace for the Medivell Labs owner. AgencyOS manages sales, clients, delivery, finance, automation connections, and business performance.

## Initial modules

- Executive dashboard
- CRM and sales pipeline: leads, contacts, deals, activity, and follow-ups
- Client management and onboarding
- Project delivery: tasks, milestones, deadlines, and templates
- Finance: invoices, manual payments, expenses, receivables, and profit
- Automation connections, using n8n for execution
- Business intelligence
- Workspace settings

## Planned AI capabilities (future phase)

The owner has requested a centralized OpenAI/Gemini gateway and four owner-controlled agents: Research, Planning, Lead Discovery, and Personal Assistant. These are planned only and are not part of the implemented initial release. Provider calls must remain server-side, use owner-scoped context and tool permissions, and require explicit owner approval for sensitive actions. See the AI architecture documents; implement only after a separate phase approval.

No team permissions, client logins, multi-tenancy, payment gateway, or custom workflow engine in the initial release. Support PKR, USD, GBP, AUD, and CAD; never aggregate mixed currencies without an explicit exchange rate.

Client onboarding converts a won deal into an owner-only account, preserves a snapshot of company and primary-contact details, and tracks a standard internal checklist. It does not provide client portal access.
