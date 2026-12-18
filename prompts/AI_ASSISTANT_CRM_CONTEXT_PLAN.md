# AgencyOS assistant CRM context plan

## Goal

Let the owner ask a read-only question about a small, explicitly selected set of CRM leads through the existing assistant and AI gateway.

## Scope

- Add an owner-only lead picker to `/assistant`; require explicit selection (maximum 10 leads) for each request.
- Fetch only allowlisted lead fields server-side using `owner_id` and selected IDs: company name, website, industry, country, lead source, requested services, and status.
- Exclude contacts, phone/email, free-form notes, activities, deals, and all other business modules.
- Re-fetch selected records on every submission; never trust client-provided lead text or owner IDs.
- Expand the provider disclosure to identify selected CRM fields as provider-bound data, with an explicit acknowledgment before each run.
- Bound and sanitize the context payload, send it through `runConfigured`, and keep tool policy empty/read-only. Do not persist raw prompts or outputs.
- Keep the current provider configuration, run budget, cooldown, and idempotency controls.
- Add focused tests, docs, security review, and full validation. No database migration expected.

## Out of scope

Contact details, notes or activity text, deals/finance/project/client data, searches over all leads, provider-generated CRM writes, tools, n8n execution, background runs, and automatic lead selection.

## Validation

- Test input and selected-ID limits, owner scoping, excluded fields, provider disclosure validation, repeated submission handling, and safe output display.
- Run full tests, lint, typecheck, production build, and review regressions/security.

## Status

Approved and implemented on `codex/ai-assistant-crm-context`; validation is in progress. No database migration was needed.
