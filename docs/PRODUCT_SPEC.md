# AgencyOS product scope

Private workspace for the Medivell Labs owner. AgencyOS manages sales, clients, delivery, finance, automation connections, and business performance.

## Initial modules

- Executive dashboard
- CRM and sales pipeline: leads, contacts, deals, activity, and follow-ups
- Client management and onboarding
- Project delivery: tasks, milestones, deadlines, and built-in Website & landing page, Brand identity, and AI workflow delivery starters
- Finance: invoices, manual payments, expenses, receivables, and profit
- Website & pages: owner-only tracking for externally hosted website and landing pages; no built-in page editor or publishing in the initial release
- AI Workflows hub for sticky-note ideas and private automation export files, with optional read-only n8n activity
- Lead Magnets private owner library for campaign guides, checklists, templates, and other supported document files
- Business intelligence at `/business-analytics` (cash movement and current pipeline); AI usage reporting at `/analytics`
- Workspace settings

Workspace settings let the owner update the profile display name, default finance currency, and reporting timezone. Existing AI provider/model settings remain separate.

## AI capabilities

The owner-only OpenAI/Gemini gateway, model and budget settings, usage reporting, read-only Personal Assistant, public-source Research and Lead Discovery agents, and project-scoped Planning Agent are implemented. Planning sends only the goal, optional owner context, and an explicitly selected project summary. Task creation and Lead Discovery CRM imports each require a separate exact-batch approval and one-time database transaction. Provider calls remain server-side, use owner-scoped access, and require explicit owner approval for sensitive actions. See the AI architecture documents.

Business Analytics reports date-based payments and expenses for 12 calendar months and the current sales pipeline. It keeps currencies separate and does not infer stage history, accrual revenue, or operating profit.

No team permissions, client logins, multi-tenancy, payment gateway, or custom workflow engine in the initial release. Support PKR, USD, GBP, AUD, and CAD; never aggregate mixed currencies without an explicit exchange rate.

Client onboarding converts a won deal into an owner-only account, preserves a snapshot of company and primary-contact details, and tracks a standard internal checklist. It does not provide client portal access.
