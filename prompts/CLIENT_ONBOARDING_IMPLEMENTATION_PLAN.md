# Client Management + Onboarding

## Goal

Replace the Clients placeholder with an owner-only client workspace. Convert won CRM deals into clients and track a standard onboarding checklist.

## Scope

- Convert an eligible won deal from `/clients`; show the source company/contact and deal amount/currency.
- Prevent converting the same lead twice. Perform client creation, default checklist creation, and lead status update in one database transaction.
- Show searchable client records and client details, with primary contact and linked deal.
- Add a default internal checklist for kickoff, agreement, access, goals, assets, and project setup. Track each item as complete or incomplete.
- No client logins, client-facing portal, file storage, project task system, custom automation, or speculative lifecycle features.

## Data and security

- Add `clients` and `client_onboarding_items` in a timestamped Supabase migration.
- Keep a composite owner foreign key for source lead and deal relationships; enforce one client per lead.
- Enable RLS on both tables. Grant only required authenticated privileges; derive ownership from `auth.uid()` in an invoker-scoped conversion RPC.
- Validate all server-action form data with Zod and verify the authenticated user.
- Queries remain server-side and owner-filtered; never use service-role credentials.

## Implementation

- Feature branch: `codex/client-onboarding` from `feature/sales-crm`.
- Add client domain validation, owner-scoped queries, conversion/checklist server actions, client list, client detail route, and accessible forms.
- Extend Supabase database types, client setup documentation, database design, and product documentation.
- Add focused validation and migration security tests. Run tests, typecheck, lint, production build, diff/security review, then commit as `feat: implement client onboarding`.

## Approval

Approved by the owner with “Start”.
