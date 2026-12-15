# Implementation plan: executive dashboard

**Status:** approved and implemented on `codex/ai-infrastructure`. The owner-only dashboard uses a read-only Supabase summary function with grouped currency totals. No provider calls or client access were added.

## Repository findings

- `/dashboard` is currently a placeholder with four empty metric cards and empty project/task panels.
- CRM, client onboarding, project delivery, and finance data are already in Supabase with owner RLS.
- Currency values use PKR, USD, GBP, AUD, and CAD; reports must group by currency and never add unlike currencies.
- The profile stores the workspace timezone, which should determine the business date and month boundaries.
- `/analytics` now reports AI usage and should remain separate from business performance analytics.

## Proposed scope

1. Replace `/dashboard` placeholders with owner-specific metrics: active leads, active opportunities, revenue received this month, outstanding sent invoices, active projects, and upcoming/overdue tasks and follow-ups.
2. Group deal amounts, paid revenue, and outstanding balances by currency. Do not convert currencies or show a mixed-currency grand total.
3. Use the workspace timezone for business date/month boundaries. Include a short date/timezone label on the page.
4. Use a narrow read-only Supabase function for exact server-side aggregates and short actionable lists. It derives the owner from `auth.uid()`, runs as `SECURITY INVOKER` with a fixed search path, and remains subject to existing RLS. The function must not accept an owner ID.
5. Add Zod validation for the returned summary shape and provide empty, loading, and sanitized error states. Link cards and lists to existing CRM, finance, clients, and project routes.
6. Do not create new business tables, background jobs, dashboards for clients, or AI interactions.

## Expected files

- `supabase/migrations/20261215071202_executive_dashboard_summary.sql` (applied and verified)
- `src/lib/supabase/database.types.ts`
- `src/features/dashboard/domain.ts` and focused tests
- `src/features/dashboard/queries.ts`
- `src/features/dashboard/components/executive-dashboard.tsx`
- `src/app/dashboard/page.tsx`
- `src/features/dashboard/migration.test.ts` and `security.test.ts`
- `src/app/globals.css` if shared styles are insufficient
- Product/architecture documentation and this plan

## Validation and rollout

- Test summary response validation, currency grouping, empty data, and timezone boundary behavior.
- Review SQL against existing constraints and RLS; verify no mixed-currency arithmetic and no sensitive text is returned.
- Run tests, TypeScript check, lint, production build, and `git diff --check`.
- Apply the checked-in migration to connected Supabase after local checks, verify function grants/search path and migration ledger, then commit on the feature branch.
- No provider call, deployment, or GitHub push is included.

## Approval gate

Approve or revise this exact scope before implementation.
