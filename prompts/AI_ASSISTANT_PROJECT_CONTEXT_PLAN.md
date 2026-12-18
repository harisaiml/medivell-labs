# AgencyOS assistant project context plan

## Goal

Let the owner ask read-only questions about a small, explicitly selected set of project timelines and statuses through `/assistant`.

## Precautions

- The owner selects at most 5 projects for each run; the server re-fetches the selection using the authenticated owner and current project records.
- Do not send project names, UUIDs, client IDs/names, descriptions, task or milestone titles/descriptions, or any client contact data to the provider.
- Send only anonymized labels (`Selected project 1`, etc.), project status, and start/due dates. No task or milestone detail in this phase.
- Require the existing explicit provider acknowledgment, update its disclosure to name these exact fields, and include only selected records in the request.
- Treat these fields and user context as untrusted; keep the assistant read-only, without tools or writes.
- Cap the combined serialized context at 8,000 characters; return a clear validation error rather than silently truncating project records.
- Keep existing owner/provider settings, budget reservation, cooldown, and idempotency controls.

## Scope

- Add a picker using only a small recent-project option list, displaying project names only to the authenticated owner.
- Add server validation for up to 5 unique project IDs and an owner-scoped exact-field query.
- Project selected database rows to anonymized status/date objects before serialization to the gateway.
- Add focused tests for input caps, owner filters, forbidden field exclusion, anonymization, disclosure, and size bounds.
- Update AI security/gateway docs. No migration or new provider integration is expected.

## Out of scope

Client identity, project names/IDs in provider payloads, task/milestone content, CRM/finance access expansion, project writes, tools, n8n, background runs, and unselected project search.

## Validation

- Run full tests, lint, typecheck, production build, and review data-minimization/security boundaries.
- No Supabase migration should be needed; report any evidence otherwise before changing the schema.

## Status

Approved and implemented on `codex/ai-assistant-project-context`; 127 tests, lint, typecheck, and production build pass. No database migration was needed.
