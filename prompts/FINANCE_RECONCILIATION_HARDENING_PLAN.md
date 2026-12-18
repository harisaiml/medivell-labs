# Finance Reconciliation Hardening Plan

## Goal

Make invoice balances, payment totals, and expense summaries exact and complete for the records shown by the finance workspace, including datasets larger than the current 2,000-row line-item/payment query caps.

## Current findings

- `src/features/finance/queries.ts` loads at most 2,000 invoice items and 2,000 payments, then sums database decimal strings as JavaScript `number` values.
- `src/features/finance/components/finance-workspace.tsx` computes receivables and expense totals with floating-point arithmetic and derives paid-in-full state from those values.
- `docs/setup/FINANCE.md` describes these record limits; `docs/AI_ARCHITECTURE.md` records this as a reconciliation blocker.
- Finance tables already use owner-scoped RLS and the payment RPC remains authoritative for rejecting overpayments.

## Proposed scope

1. Add a small finance money utility that parses supported two-decimal monetary strings into integer minor units, performs additions/subtractions in integers, and formats display values without floating-point drift.
2. Replace capped child-record loading with bounded pagination or a server-side owner-scoped aggregation path. Preserve the invoice list limit of 200 while ensuring every displayed invoice has complete item/payment totals and history; ensure expense totals are computed across all matching rows without silently truncating results.
3. Keep currency totals separated. Do not change the supported currency list, invoice/payment business rules, or introduce cross-currency conversion.
4. Surface a clear load error if any page or aggregation query fails; never present partial totals as complete.
5. Update finance documentation to state the actual completeness and limits of each displayed list and aggregation.

## Data and migration decision

Prefer a paginated read path over new database functions if it can keep query count and response sizes bounded. If a database aggregation function is needed for unbounded expense totals or complete per-invoice aggregation, add it only through a migration with fixed `search_path`, `auth.uid()` owner checks, revoked public/anonymous execution, authenticated-only grants, and tests proving owner isolation. Do not query or modify business records during migration verification.

## Validation

- Add focused unit tests for exact decimal parsing, sums, subtraction, zero balance, and boundary values supported by the database schema.
- Add query tests for pagination across more than 2,000 child rows, complete totals, and failure behavior that prevents partial data from appearing complete.
- Extend finance security tests if a migration or RPC is introduced.
- Run relevant tests, lint, strict typecheck, and production build; inspect the final diff for regressions and secret exposure.
- If a migration is added, apply the checked-in pending migration to the configured Supabase project after local validation and verify the remote migration ledger is up to date. Skip unrelated Vault changes and report any blocker accurately.

## Out of scope

- Reconciliation exports, tax handling, recurring invoices, payment-provider integration, expense pagination UI, multi-currency conversion, or changes to finance permissions.

## Approval gate

No implementation begins until the owner explicitly approves this plan.
