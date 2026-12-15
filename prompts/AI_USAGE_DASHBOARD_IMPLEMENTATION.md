# Implementation plan: AI usage and budget dashboard

**Status:** approved and implemented on `codex/ai-infrastructure`. The dashboard is owner-only and read-only. No schema changes, agent implementations, or provider calls were made.

## Repository findings

- The `/analytics` route is a generic placeholder; shared workspace authentication and layout are already available.
- `ai_usage_events` records token counts, estimated USD cost, provider/model, and timestamp. `ai_agent_runs` records agent slot, status, provider/model, and lifecycle timestamps. `ai_budget_reservations` records reserved, settled, and released amounts. Existing RLS limits these records to the owner.
- `ai_owner_budgets` and `ai_agent_configs` store owner-wide and per-slot daily/monthly limits.
- Existing feature query modules authenticate with `auth.getUser()` and use the normal user-scoped Supabase client. No service-role access is needed.
- There are no current AI runs or agent executors, so the page needs clear empty states and must not imply that AI agents are active.

## Proposed scope

1. Replace `/analytics` placeholder with an AI usage dashboard for the signed-in owner.
2. Show current UTC day and month estimated spend, configured limits, pending reserved amounts, token totals, and run counts by status. Label provider spend as estimated USD and keep reserved cost separate from settled usage.
3. Show bounded recent run history with slot, provider/model, status, timestamps, token counts, estimated cost, and sanitized error code. Do not render prompts, inputs, outputs, digests, or provider request IDs.
4. Add a simple recent-period cost breakdown by date and provider/model using the existing usage data. Use a fixed bounded period and explain the date basis; do not mix invoice currency with provider spend.
5. Load data through a server-only query module after authentication, filtering by the authenticated owner and using bounded time windows/row counts. Respect RLS. Do not add an RPC or table unless implementation reveals the bounded client-side aggregation is insufficient.
6. Provide accessible labels and empty/loading/error states. Include a link to `/settings` for adjusting limits.

## Expected files

- `src/features/analytics/queries.ts`
- `src/features/analytics/domain.ts` and focused aggregation tests
- `src/features/analytics/components/ai-usage-dashboard.tsx`
- `src/app/analytics/page.tsx`
- `src/features/analytics/security.test.ts`
- `src/app/globals.css` (only if existing shared styles are insufficient)
- `docs/AI_GATEWAY.md`, `docs/AI_DATABASE_SCHEMA.md`, and this plan
- No database migration is expected for the proposed read-only view.

## Validation

- Test UTC date boundaries, aggregation, pending reservation handling, empty data, and estimate labeling.
- Test that the query authenticates, uses owner-scoped tables, bounds the period/results, and that UI data excludes sensitive run fields.
- Run the full tests, TypeScript check, lint, and production build; review the diff and security implications.

## Out of scope

- Agent execution, provider calls, prompt/response history, export, client-facing reporting, invoicing analytics, and schema changes.
- No provider cost is presented as exact billing; all usage cost remains an estimate based on configured prices.

## Approval gate

Approve or revise this exact scope before implementation.
