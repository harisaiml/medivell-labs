# AgencyOS — Website & Landing Pages phase plan

## Goal

Add an owner-only workspace for tracking Medivell Labs pages and campaigns hosted elsewhere. This fulfills the original Website and landing pages module request without adding a page builder or publishing system.

## Scope

- Add a Website & Pages navigation entry and feature route.
- Store pages with name, URL, page type, status, campaign/source label, notes, and last-reviewed date.
- Add owner workflows to create, edit, archive, and open tracked pages.
- Show a useful list with search and status/type filters, plus a clear empty state.
- Keep performance analytics out of this phase unless entered from a real connected source; do not show fabricated visitor or conversion figures.
- No website hosting, page editor, publishing, visitor tracking, external analytics integration, or public/client access.

## Data and security

- Add a checked-in Supabase migration for the pages table, appropriate constraints/indexes, and RLS restricted to the authenticated owner.
- Use the existing authenticated server/database patterns; do not use a browser service-role key.
- Validate all mutations with Zod on the server and constrain URL schemes to HTTP/HTTPS.
- Keep page records in Supabase as the source of truth.

## UI and architecture

- Follow the existing feature-based layout and Signal Noir design system.
- Reuse the current workspace shell, form, table/card, feedback, and button components where appropriate.
- Keep the experience owner-only and accessible with labels, keyboard operation, and visible validation/errors.

## Validation and completion

- Add focused domain, action/security, migration, and UI contract tests consistent with nearby features.
- Run relevant tests, lint, typecheck, and production build.
- Review authorization, URL validation, empty/error states, and regressions; update product documentation.
- After local validation, apply this phase's migration to the configured Supabase project and verify the remote migration ledger. Skip unrelated Vault changes and report any blocker.
- Commit on a feature branch with a conventional, feature-scoped commit; never commit to `main`.

## Approval boundary

Implementation starts only after explicit approval of this plan. If the intended scope is building and publishing pages inside AgencyOS, this plan must be revised first.
