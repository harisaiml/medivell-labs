# AgencyOS — Sales CRM implementation plan

## Scope

Implement the first live business module at `/crm`: a lead database and connected sales pipeline. Keep the app private and single-owner. Update the shared workspace label to **Medivell Labs** so the agency identity appears in the UI; keep **AgencyOS** as the product name.

## Data model

Add one migration for these owner-scoped tables:

- `leads`: company, website/social links, industry, source, country/location, requested services, lead status, notes, timestamps, soft-delete timestamp.
- `contacts`: contact name, email, phone, primary flag, and `lead_id` relationship. A partial unique index prevents duplicate non-null emails per owner while allowing multiple contacts per company.
- `deals`: lead relationship, title, stage, amount, currency, expected close date, and timestamps.
- `activities`: lead relationship, call/email/meeting/note type, summary, activity time.
- `follow_ups`: lead relationship, due time, note, completion time.

Use UUIDs, foreign keys, UTC timestamps, supported currency codes, `updated_at` triggers, indexes for owner/status/search/date queries, RLS on every table, and policies that bind `owner_id` to `auth.uid()`. No service-role client.

## UI and behavior

- CRM workspace with accessible lead table and pipeline board/table switch.
- Create and edit leads, contacts, and deals through server actions.
- Search and filter by lead status, source, and pipeline stage.
- Move deals between stages with keyboard-accessible controls.
- Add activity notes and schedule/complete follow-ups.
- Flag duplicate contact emails with a clear validation message.
- Export the current lead list as CSV. Defer CSV import until a separate approved plan.
- Keep client conversion actions out of this feature; the client module will add that flow.

## Validation and tests

- Zod schemas validate every mutation on the server; normalize emails and validate URLs/currency.
- Unit tests cover schemas, CSV escaping, and filtering/serialization helpers.
- Security review covers RLS on all five tables, owner-scoped queries, safe action errors, and no private keys in client bundles.
- Run tests, typecheck, lint, and production build.

## Documentation and Git

- Update database design, product setup docs, and CRM usage notes.
- Create branch `feature/sales-crm`; commit separately as `feat: implement sales CRM` after checks pass.
- No GitHub remote is configured. Keep this feature local unless a repository is provided.

## Approval gate

Approved by the owner. Implemented on `feature/sales-crm`; focused tests, typecheck, lint, and production build pass. Migration is ready but has not been applied because this workspace has no Supabase project credentials.
