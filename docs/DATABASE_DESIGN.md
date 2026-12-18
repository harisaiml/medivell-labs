# AgencyOS database design

## Conventions

- UUID primary keys; `created_at` and `updated_at` timestamps in UTC.
- Foreign keys preserve relationships. Use soft deletion only where retained history is needed.
- Store every monetary amount with its ISO currency code. Never sum currencies without a documented exchange rate.
- Every exposed business table enables RLS and scopes records to `auth.uid()`.

## Foundation migration

`profiles.id` references `auth.users.id` and is the owner identity. The auth-user trigger creates a profile. The owner may read and update only their own profile. Business tables will be added in their feature migrations, each with an owner foreign key and matching RLS policies.

## Planned domain tables

`profiles`, `leads`, `contacts`, `deals`, `activities`, `follow_ups`, `clients`, `services`, `projects`, `tasks`, `milestones`, `invoices`, `invoice_items`, `payments`, `expenses`, `files`, `integrations`, `automation_logs`, and `notifications`.

## CRM migration

`20261213000000_sales_crm.sql` implements owner-scoped `leads`, `contacts`, `deals`, `activities`, and `follow_ups`. Contact email is unique per owner when present. Lead/deal relationships include `owner_id` in their foreign keys. CRM create/edit RPCs run as the authenticated invoker and take ownership from `auth.uid()`; they cannot accept a caller-supplied owner ID. A restricted trigger keeps the lead search vector synchronized, including requested services. No hard-delete permission is granted.

## Client onboarding migration

`20261213020000_client_onboarding.sql` adds owner-scoped `clients` and `client_onboarding_items`. Each client references one source lead and one won deal using composite owner foreign keys; a unique lead constraint prevents duplicate conversions. A trigger revalidates the won deal and active lead, snapshots the primary contact/company details, creates six onboarding steps atomically, and marks the lead converted. Checklist seeding uses a fixed-path security-definer trigger function that checks `auth.uid()` against the new owner; direct execution is revoked. Authenticated updates are limited to client status/notes and checklist completion timestamps. No hard-delete permission is granted.

## Project delivery migration

`20261214000000_project_delivery.sql` adds owner-scoped `projects`, `project_milestones`, and `tasks`. Projects reference clients with composite owner foreign keys; milestones and tasks are similarly bound to their parent project, and tasks cannot reference a milestone from another project. The tables enable RLS with owner-scoped select, insert, and update policies; authenticated hard deletes are not granted. Tasks track status, priority, optional milestone, and due date. Milestones track due dates and completion timestamps.

## Finance migration

`20261215000000_finance.sql` adds owner-scoped `invoices`, `invoice_items`, `payments`, and `expenses`. Invoices reference clients through composite owner foreign keys; items and payments reference invoices with owner-scoped composite foreign keys. Monetary values retain a supported ISO currency code and must not be aggregated across currencies. Invoice items and manual payments are created through narrowly granted security-definer RPCs with a fixed search path, explicit `auth.uid()` checks, row locking for balance validation, and public/anonymous execution revoked. Direct table access is read-only for invoices, items, and payments; expenses allow owner-scoped inserts. No hard deletes are granted.

## Lead Magnets migration

`20261218140134_lead_magnets.sql` adds the owner-scoped `lead_magnets` file metadata table and a separate private `agency-lead-magnets` Supabase Storage bucket. RLS and storage policies bind all reads, inserts, and deletes to the authenticated owner. The library accepts an allowlist of document, spreadsheet, presentation, text, data, HTML, and raster-image formats up to 20 MB. Download links are short-lived and force attachment downloads; files are never rendered, executed, or published by AgencyOS.
