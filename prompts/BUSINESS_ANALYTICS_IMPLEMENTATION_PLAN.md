# Business Analytics Implementation Plan

**Status:** Approved and implemented on `codex/business-analytics`.

## Goal

Add an owner-only reporting page for business performance without replacing or mixing it with the existing AI usage and safety reports.

## Repository findings

- `/analytics` currently reports AI usage and safety review data. The product spec calls for separate business intelligence.
- `/dashboard` already provides a current executive snapshot, but it does not show a 12-month money movement report or a detailed sales pipeline breakdown.
- Supabase already stores owner-scoped deals, payments, and expenses. Deal stages represent the current pipeline state; payments and expenses have date-only accounting fields.
- Finance now uses exact minor-unit arithmetic and owner-scoped pagination. Unlike currencies must remain separate.

## Proposed scope

1. Add `/business-analytics` and a navigation entry. Rename the existing `/analytics` navigation label to **AI Usage** so the two reports are clear; leave its route and content intact.
2. Show 12 calendar months total (the current month plus the prior 11 months) of recorded payments and expenses, grouped by calendar month and currency. Define revenue as manual payments recorded on `paid_on`, and costs as expenses recorded on `spent_on`; do not call this accrual revenue or accounting profit.
3. Show the current sales pipeline as deal counts and exact amounts grouped by current stage and currency. Do not infer historical conversion because stage transition history is not stored.
4. Use the authenticated owner's profile timezone to identify the current local month. Keep date-only payment/expense records as entered; do not reinterpret them as timestamps.
5. Keep queries server-only, authenticated, owner-filtered, and subject to existing Supabase RLS. Paginate the current deal inventory and bounded date-range payment/expense records, then aggregate in exact minor units. If any required query fails, suppress the report and show a sanitized error rather than partial totals.
6. Use accessible tables and concise summary cards, with explicit currency labels and clear empty states. Avoid chart libraries, exports, forecasts, new integrations, and AI calls in this phase.

## Data and migration decision

Use the existing deals, payments, expenses, and profile tables. No schema change or migration is expected. Do not read or modify business rows outside the owner's RLS-scoped report queries.

## Validation

- Add focused tests for 12-month date boundaries, timezone current-month selection, stage/currency grouping, exact monthly totals, empty data, and failed pagination.
- Review every query for owner scoping and ensure no mixed-currency arithmetic or unsupported claims about historical conversion/accounting profit.
- Run tests, lint, strict typecheck, production build, and `git diff --check`.
- Since this phase is expected to add no migration, do not alter the Supabase database. If implementation unexpectedly needs schema changes, stop and submit a revised plan for approval.
- Update product/setup documentation and commit this feature separately on a feature branch.

## Out of scope

AI usage reporting changes, CRM stage-transition history, profit after payroll/tax, currency conversion, forecasting, exports, client-facing reports, website analytics, and third-party analytics integrations.

## Approval gate

No implementation begins until the owner explicitly approves this plan.
