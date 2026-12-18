# AgencyOS assistant payload review plan

## Goal

Show the owner the exact bounded request data and configured provider/model before any assistant request is sent externally.

## Scope

- Add an owner-only review step between selecting inputs and running the assistant.
- Preview the exact question, supplied context, selected CRM allowlist, anonymized project status/dates, and output limits that will be sent.
- Show the configured provider and model identifier; never include API keys or other credentials.
- Render all user and database text as escaped plain text; never render HTML/Markdown from inputs.
- Require an explicit second confirmation on the preview screen before the provider call.
- On confirmation, revalidate all fields, selections, owner scope, size limits, and regenerate the canonical outbound payload server-side. Do not use client-provided record text as the provider payload.
- If any selection or text changes after preview, require a new preview. Keep the existing provider disclosure, budget, rate limit, idempotency, and field allowlists.
- Keep provider calls off the preview action; add tests that verify preview itself performs no gateway call and changed data invalidates confirmation.
- Update security docs and run full tests, lint, typecheck, production build.

## Out of scope

New data fields, additional business modules, persistence of prompt/preview text, model tool use, streaming, n8n, schema changes, or business writes.

## Status

Approved and implemented on `codex/ai-assistant-payload-review`. Tests, lint, typecheck, production build, and diff checks pass. No database migration is required.
