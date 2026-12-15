# AgencyOS — AI Workflows implementation plan

## Goal

Replace the `/automations` placeholder (shown as **AI Workflows**) with a private owner workspace for viewing approved n8n workflows and their recent executions. n8n remains the execution service; AgencyOS does not implement a workflow engine.

## Scope

1. Add a server-only n8n API client. Read the instance URL and API key from validated server environment variables; never return the API key to the browser or store it in Supabase.
2. Add authenticated, server-side, Zod-validated reads for the workflow inventory and bounded recent execution history. Handle unavailable or unconfigured n8n with a clear status and safe errors.
3. Replace the placeholder with an accessible, responsive AI Workflows page showing workflow name, active state, last execution, status, and a link to the n8n instance where useful.
4. Restrict the first release to read-only operations. No workflow import, activation, editing, deletion, manual triggering, or arbitrary webhook URLs.
5. Add focused tests for auth, input validation, API response parsing, bounded queries, and secret/error redaction. Run lint, typecheck, tests, and production build; update architecture/setup docs and review security.

## Template review

The user-provided `awesome-n8n-templates` directory is reference material only. Candidate workflows for later, separately approved use are:

- Lead qualification and follow-up.
- Client onboarding.
- Invoice intake/validation.
- Signed webhook verification and resilient API handling.

Do not import or execute templates in this phase. Before adapting any template, inspect its nodes and external services, remove embedded credentials, verify permissions and data handling, and preserve the repository's CC BY 4.0 attribution requirement.

## Data and security

- Use the n8n public API with a narrowly scoped read-only key where the deployed n8n version/plan supports scopes; request only `workflow:list` and `execution:list` because the integration only calls collection endpoints. Never request workflow write or execution control permissions for this phase.
- Keep the API key and instance URL in server-only deployment environment variables. Do not log them or include them in errors, page props, client bundles, or Supabase rows.
- Require the existing authenticated owner session on every page data request. Validate query limits server-side and cap returned executions.
- Parse and project only the fields needed by the UI; do not expose raw n8n execution payloads or node data.
- This read-only phase requires no Supabase schema change. Supabase remains the source of truth for AgencyOS business data; n8n remains authoritative for its own workflow inventory and execution history. Add a migration only if a later approved requirement needs persistent AgencyOS-side records.

## Implementation status

Implemented on branch `codex/ai-workflows`. Validation: 93 tests, TypeScript, lint, and production build passed. No Supabase migration is needed for this read-only integration. Local n8n variables are not configured yet, so live API verification remains pending. Add the URL and API key to ignored `.env.local` or hosting secrets; do not paste secret values into chat.
