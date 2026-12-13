# Client management and onboarding

Apply `supabase/migrations/20261213020000_client_onboarding.sql` after `20261213000000_sales_crm.sql`.

## Workflow

- Mark an opportunity **Won** in Sales CRM.
- Open **Clients** and convert the eligible won deal. The database rechecks ownership and won status when saving.
- AgencyOS creates a client record, snapshots the lead company and primary contact, seeds six checklist steps, and marks the lead **Converted** in the same transaction.
- Open the client record to update lifecycle status and complete or reopen onboarding steps.
- Search or filter the client list by company and lifecycle status.

Only the workspace owner can access client and onboarding records. Client logins, portal access, uploads, and project task management are outside this phase.
