# Implementation plan: AI provider and budget settings

**Status:** approved and implemented on `codex/ai-infrastructure`. Provider and model settings, persisted pricing, key-presence indicators, and owner spend limits are included. No agents were implemented and no provider calls were made.

## Repository findings

- `/settings` currently renders the generic `ModuleLanding` placeholder.
- Feature server actions use Zod validation, `createClient()`, `auth.getUser()`, Supabase RLS, `revalidatePath()`, and accessible form state.
- Supabase already has `ai_agent_configs` and `ai_owner_budgets`, both owner-scoped with RLS. The current config table does not persist price inputs, so the gateway receives pricing as a caller argument and cannot yet load the saved settings itself.
- The gateway is on `codex/ai-infrastructure`; the previous gateway feature commit is `2a679bd`.

## Approved-feature proposal

Build a private Settings section to configure provider/model selection and cost controls for the existing fixed configuration slots. No client logins, agents, business tools, provider test calls, or public AI endpoint.

1. Extend `ai_agent_configs` with nullable integer micros-per-million rates for uncached input, cached input, and output, plus an effective date and HTTPS pricing-source URL. Add database checks so all rates and their source metadata are either complete together or absent. Do not put credentials in the database.
2. Update `start_ai_run` to return the saved pricing values with the owner-selected provider/model configuration. Update `runConfigured` and `runConfiguredStream` to use those persisted values rather than caller-provided prices. Keep historical usage rows immutable with their existing pricing snapshot.
3. Add a typed model option registry based on the existing capability catalog. Permit only registry model IDs and capabilities; no default provider or model. Require an explicit owner selection before enabling a configuration.
4. Replace the generic `/settings` placeholder with an accessible AI configuration section. Show whether each provider key is present as a boolean only. Never render, accept, log, or persist secret values. Do not add a “test connection” button because it would make a billable provider request.
5. Add owner budget controls for daily/monthly USD limits, per-slot daily/monthly limits, per-run cap, input/output limits, and timeout. Explain that provider costs are estimates and require a current public pricing source/date.

## Expected files

- `supabase/migrations/<generated-version>_ai_provider_settings.sql`
- `src/lib/supabase/database.types.ts`
- `src/features/settings/domain.ts`
- `src/features/settings/queries.ts`
- `src/features/settings/actions.ts`
- `src/features/settings/components/ai-settings.tsx`
- `src/app/settings/page.tsx`
- `src/lib/ai/configured-run.ts`
- `src/lib/ai/capabilities.ts` (only if the reviewed model option registry needs expansion)
- `src/lib/ai/*` focused tests and settings security tests
- `docs/AI_GATEWAY.md`, `docs/AI_DATABASE_SCHEMA.md`, and this plan

Generate the migration filename using the installed Supabase CLI workflow, not a guessed timestamp. Apply it to the connected Supabase project only after local checks, then verify the migration ledger, table RLS, owner policies, and function permissions.

## Validation

- Zod tests for provider/model selection, complete pricing tuples, HTTPS source, budgets, and bounded token/timeout values.
- Action tests for unauthenticated access, invalid input, owner scoping, disabled credentials, and no key values in returned UI state.
- Database migration tests for constraints, RLS, owner policies, and safe function grants.
- Gateway tests proving persisted pricing is used and no provider call can happen when config or budget is absent.
- Run tests, typecheck, lint, production build, secret scan, dependency review, and final security/regression review.

## Out of scope and risks

- No agent prompts or execution, no tool dispatch, no AI assistant UI, no live provider calls, and no provider credentials are changed.
- Price values are manually entered from the current provider pricing source; they remain estimates and must be refreshed when provider pricing changes.
- This settings work depends on the new AI schema migration being applied to the connected Supabase project.

## Approval gate

Approve or revise this exact scope before implementation.
