# Finance hardening implementation plan

## Goal

Make displayed invoice totals and balances exact, and ensure invoice items and payments for the displayed invoices are fully loaded rather than silently truncated at 2,000 rows.

## Scope

- Preserve the existing owner-only Finance experience and database RPCs as the authoritative write path.
- Use exact integer minor-unit arithmetic for database decimal values and aggregate totals; keep currencies separated.
- Paginate invoice items and payments for the latest 200 displayed invoices until all matching rows are read.
- Keep the latest 200 invoices and expenses as the visible list scope. Clearly preserve that scope in labels and documentation.
- Add focused tests for decimal conversion, aggregation, pagination, and ownership-filter preservation.
- Update Finance and security documentation. No schema change or Supabase migration is expected.

## Likely files

- `src/features/finance/queries.ts`
- `src/features/finance/components/finance-workspace.tsx`
- `src/features/finance/domain.ts` and focused tests
- `src/features/finance/queries.test.ts` or the repository's established query-test pattern
- `docs/setup/FINANCE.md`
- `docs/AI_ARCHITECTURE.md` only if its existing Finance follow-up note needs correction

## Validation and review

- Mock Supabase query pages to prove pagination continues until exhaustion and remains scoped to the authenticated owner and visible invoice IDs.
- Test exact decimal handling, partial payments, exact-paid balances, and multiple currencies without floating-point drift.
- Run focused tests, full tests, lint, typecheck, and production build.
- Review for regressions in payment recording, invoice status display, and currency formatting.
- Do not alter payment gateway behavior, invoice history scope, or database schema in this phase.

## Approval gate

Approved and implemented on `codex/finance-hardening`.

## Completion

- Decimal amounts and aggregates use `bigint` minor units; formatting preserves exact cents, including totals above JavaScript's safe integer range.
- Invoice item and payment reads are paginated with exact counts, batched invoice ID filters, and session-owner filters. Any incomplete query hides finance details and balances.
- The visible scope is labeled as the latest 200 invoices and expenses; client names remain limited to 1,000.
- Supabase migration ledger matches every checked-in migration. This feature changes no schema, so no migration was applied.
- Validation passed: 108 tests, lint, typecheck, and production build.
