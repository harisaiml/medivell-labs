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

`20261213000000_sales_crm.sql` implements owner-scoped `leads`, `contacts`, `deals`, `activities`, and `follow_ups`. Contact email is unique per owner when present. Lead/deal relationships include `owner_id` in their foreign keys. CRM create/edit RPCs run as the authenticated invoker and take ownership from `auth.uid()`; they cannot accept a caller-supplied owner ID. Lead search uses a generated text-search document. No hard-delete permission is granted.
