# AgencyOS read-only assistant phase plan

## Goal

Add the first owner-triggered AI feature through the existing server-only gateway, without tools, background execution, streaming, or automated business writes.

## Scope

- Implement a single Personal Assistant request that answers questions using only owner-provided text/context; do not fetch CRM, finance, client, or project records in this phase.
- Validate requests with the existing versioned `assistant` Zod input contract and enforce a strict input/output size limit.
- Require an authenticated owner, an enabled and capability-verified provider/model configuration, and existing per-run/owner spend reservations.
- Use `runConfigured` only; create no new provider SDK path and no direct browser-to-provider requests.
- Store no raw prompt or response in ordinary tables/logs. Show the response in-session and let the owner optionally save it as a private text/Markdown artifact.
- Add an explicit notice before the first submission that submitted text is sent to the configured provider; do not submit until the owner clicks Run.
- Add rate limiting/idempotency and sanitized failure states; prevent double submission from charging twice.
- Add focused tests, docs, security review, and the required production validation. Apply/verify Supabase migrations only if schema changes are found necessary; prefer no schema change for this bounded feature.

## Out of scope

- Agents/tools, CRM or finance access, model-proposed tool calls, approvals to execute business writes, n8n dispatch, scheduled/background runs, public APIs, streaming, and additional providers/models.

## Validation

- Test auth and validation boundaries, provider-not-configured behavior, output handling, idempotency, budget failure, and artifact save authorization.
- Run full tests, lint, typecheck, production build, and review provider-data handling and regressions.

## Status

Approved and implemented on `codex/ai-read-only-assistant`. Full test suite (119 tests), lint, typecheck, and production build pass. No database migration was required.
