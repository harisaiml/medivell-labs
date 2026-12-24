# Sales Ops library plan

## Scope

Add a separate **VSL / Sales Ops** workspace page for the owner’s VSL and sales essentials. Keep existing CRM and Lead Magnets unchanged.

## Library

- Save entries with a title, type (Contract, VSL, Loom video, Drive link, Other), optional notes, and reusable labels.
- Add a private document upload or an HTTP/HTTPS link. Support common office documents and PDFs up to 20 MB, following the existing library’s upload pattern. Links open externally; do not fetch or sync their contents.
- List, search and filter by type and label. Edit entry details, download uploaded documents, open links and remove entries with confirmation.
- Provide accessible forms, clear feedback and empty states. Add VSL / Sales Ops to the sidebar. Labels can be renamed and reused across entries.

## Data and delivery

- Add owner-scoped Supabase tables for entries and labels, and a private storage bucket with owner-scoped access. Use a checked-in migration and enable RLS on business tables.
- Validate input and uploads on the server with Zod and existing file checks. Keep file access private and use the existing authenticated download pattern.
- Add focused tests for validation, labels, library actions and migration behavior. Run relevant tests and the production build; update docs and review regressions.
- After local validation, apply the pending checked-in migration to the configured Supabase project and verify the migration ledger. Report any blocker.
- Work on a feature branch and use a conventional feature commit. Request approval before deploying to Vercel.

## Outside scope

E-signatures, public sharing, client access, automatic Drive/Loom syncing and document processing.

## Approval

Approved and implemented. The migration was applied to the configured Supabase project and the remote ledger was verified.
