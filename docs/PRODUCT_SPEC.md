# AgencyOS product scope

Private workspace for the Medivell Labs owner. AgencyOS manages sales, clients, delivery, finance, automation connections, and business performance.

## Initial modules

- Executive dashboard
- CRM and sales pipeline: leads, contacts, deals, activity, and follow-ups
- Client management and onboarding
- Project delivery: tasks, milestones, deadlines, and templates
- Finance: invoices, manual payments, expenses, receivables, and profit
- Website & pages: owner-only tracking for externally hosted website and landing pages; no built-in page editor or publishing in the initial release
- AI Workflows hub for sticky-note ideas and private automation export files, with optional read-only n8n activity
- Business intelligence
- Workspace settings

## AI capabilities

The owner-only OpenAI/Gemini gateway foundation, model and budget settings, and AI usage reporting are implemented. No provider requests or agent executions have been made. Research, Planning, Lead Discovery, and Personal Assistant remain future features requiring separate approval. Provider calls must remain server-side, use owner-scoped context and tool permissions, and require explicit owner approval for sensitive actions. See the AI architecture documents.

No team permissions, client logins, multi-tenancy, payment gateway, or custom workflow engine in the initial release. Support PKR, USD, GBP, AUD, and CAD; never aggregate mixed currencies without an explicit exchange rate.

Client onboarding converts a won deal into an owner-only account, preserves a snapshot of company and primary-contact details, and tracks a standard internal checklist. It does not provide client portal access.
