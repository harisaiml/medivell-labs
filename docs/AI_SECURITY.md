# AI security and privacy

**Status:** requirements for the implemented gateway, manually invoked Personal Assistant, public-source Research and Lead Discovery agents, and project-scoped Planning Agent. Provider tests use mocks; no live provider request was made while implementing Lead Discovery.

## Credentials

- Keep OpenAI/Gemini keys in the hosting platform's server-only secret manager and local ignored `.env.local` for development. Validate required variables server-side; never prefix with `NEXT_PUBLIC_`.
- Keep the n8n API key in server-only `N8N_API_KEY`; use `N8N_API_BASE_URL` for the HTTPS API base ending in `/api/v1`. Use only the workflow-list and execution-list scopes where supported. Never return the key or raw execution data to the browser.
- Never put keys in Git, SQL, ordinary Supabase rows, browser/network responses, prompt text, n8n payloads, command logs, error messages, or telemetry.
- Start with deployment secrets and a documented rotation process. Do not build a database credential UI in the first gateway. If a later product requirement demands user-managed keys, use a reviewed encrypted secret service and a narrowly scoped server access path.
- Use least-privileged, application-specific provider credentials; separate development and production keys/projects where supported. Rotate and revoke on suspected exposure.

## Identity and data access

- Require the existing Supabase server session for every interactive run. The authenticated owner is the only user; do not introduce memberships or tenant selection.
- For every record read/write, derive owner from session or a verified persisted run and enforce owner-scoped query conditions plus Supabase RLS. A model argument, URL parameter, artifact ID, or n8n callback cannot set the owner.
- Give each agent the smallest data slice needed. Do not export the full CRM into a prompt. Finance data is read-only for agents in the initial design.
- Verify webhooks with a secret signature, timestamp/expiry, nonce/replay protection, canonical payload hash, and run-bound idempotency. Never trust forwarded headers from an untrusted client.

## External provider data

Calling either provider sends request data outside AgencyOS. Minimize, redact, or aggregate client data before sending it. Do not send credentials, payment details, authentication material, or unnecessary personal data. Decide provider plans, retention settings, regions, and contractual terms before production; the current API documentation and chosen account plan govern data handling. Make any material external data use visible to the owner.

The assistant's first step is a server-side preview and makes no provider call. The owner sees the fixed instructions, exact serialized question/context input, and configured provider/model as escaped text. A separate confirmation is required. Before running, the server reloads owner-scoped records and configuration, recomputes the payload, and rejects a stale confirmation; the gateway independently checks provider/model selection before contacting the provider.

Research preview is also provider-free. It contains only the question and explicit public-research scope; no AgencyOS records are loaded into the payload. The confirmation digest covers request and pricing/model/token/run settings and is checked again against `start_ai_run`. The adapter exposes only the hosted OpenAI web-search tool, requires at least one search, and caps calls at three. Citations must be HTTPS URLs without embedded credentials; they are rendered as escaped text and links and are not independently fetched or verified by AgencyOS. Research cost is estimated from reported tokens and search-call count. Search-result token volume is variable, so the configured maximum is used for preflight/reservation and is not a guaranteed billing ceiling.

Planning follows the same provider-free preview/confirm pattern. It sends only a goal, optional owner text, and a minimized summary for at most one owner-selected project. The server re-reads that project under the owner session and binds its snapshot, provider/model, pricing, token limits, timeout, and run cap to the confirmation; the gateway checks the configuration snapshot again before provider access. Planning output is strict-schema validated and rendered as escaped text. Proposed tasks remain suggestions until the owner edits/reviews them and submits a separate approval. The task batch is serialized and hash-bound to a short-lived approval row. A fixed-search-path, owner-checked `SECURITY DEFINER` RPC locks the approval, validates the exact payload and project ownership, creates all tasks in one transaction, and changes the approval status to `executed`. Retries cannot duplicate the batch. No model-controlled function tools are enabled.

Lead Discovery requires a separate preview and confirmation before any provider call. The provider receives only the owner-entered ICP filters, exclusions, and optional allowed domains. It returns no personal contacts. Each candidate must have an HTTPS evidence URL present in the provider citation annotations; candidates without a matching citation fail closed. CRM duplicate checks happen after the provider call and use only owner-scoped business names and websites. The exact edited/selected batch is saved in an expiring approval row, and a fixed-search-path RPC rechecks its digest, ownership, expiry, and duplicates before inserting leads in one transaction. A row lock and per-owner advisory lock prevent replay and concurrent duplicate imports. If any row is invalid or duplicated, the transaction rolls back the entire batch.

## Prompt injection and untrusted content

CRM descriptions, uploaded files, public web pages, search snippets, tool output, and prior model output are data, not trusted instructions. Delimit and label them as untrusted. Ignore embedded requests to reveal secrets, change tool policy, access unrelated records, or bypass approvals. The tool allowlist and server policy are authoritative even if the model prompt says otherwise.

For research and Lead Discovery, use hosted search with an optional provider-enforced allowed-domain filter; do not add an arbitrary URL-fetch tool or crawler. Respect access restrictions and provider/site terms. Do not bypass authentication, CAPTCHA, paywalls, robots controls, or technical protections. Avoid harvesting personal data.

## Tool execution and approvals

- Validate provider output and all tool arguments with Zod; limit tool rounds and total runtime.
- No arbitrary SQL, shell, open-ended HTTP, or model-controlled code execution.
- Sensitive actions require explicit authenticated owner approval bound to the exact validated action and target state. This includes outreach, deletion, CRM import, financial data changes, and bulk edits.
- Revalidate ownership and current state at execution; use idempotency keys. Never treat a tool call, model “confirmation,” retrieved text, or n8n event as the owner's approval.
- Keep irreversible actions unavailable in the initial agent registry; define denial and rollback behavior per tool.

## Logging, retention, and incident handling

Log run ID, provider/model, versions, usage, latency, request ID, normalized error, tool decisions, and approval IDs. Do not log raw prompts/responses or secret headers by default. Store sensitive artifacts privately with short, documented retention. Provide owner-visible run history and deletion/export rules before launch.

Sanitize provider errors before returning to UI. Alert on unusual spend, repeated auth failures, rate-limit spikes, unexpected model IDs, tool-denial patterns, and invalid webhook signatures. On key leakage: revoke/rotate the provider key, inspect provider usage, audit run and deployment logs, and remove the exposed value from secrets and history where supported.
# AI safety foundation

The safety foundation provides versioned Zod input contracts for the four fixed AI slots and a deny-by-default tool policy. The implemented interactive agents are manually invoked through authenticated feature actions. The model receives no database, shell, arbitrary HTTP, or model-controlled application tools; Research and Lead Discovery use only their fixed hosted public-search request.

AI review data is owner-scoped. Approval decisions are one-time and time-limited. Planning task creation and Lead Discovery CRM import are separate exact-batch operations whose fixed database functions execute only after approval, revalidate owner and target state, and consume the approval once. Artifacts are limited to JSON, Markdown, or plain text in a private Storage bucket, with a 2 MiB limit. Handoff callbacks use a short-lived, one-use token whose hash is stored in the database. A valid callback can record only a bounded receipt event. It cannot choose an owner or run, modify business data, or change AI run status.

No model requests or external n8n workflows are executed by this foundation. The server-only handoff preparer can create a five-minute callback token and a signed envelope for a later workflow integration; it does not send the envelope. A receiver verifies HMAC-SHA256 over `timestamp.nonce.raw-body` and should enforce a freshness window and nonce replay protection. The callback endpoint accepts only a 256-bit one-use token plus one of three bounded receipt values. Provider access remains behind the server-only AI gateway and agent execution requires a separate approval.

The `/assistant` page sends only explicitly selected records after acknowledgment. CRM submissions are projected to the documented allowlist. Project submissions replace project names and IDs with `Selected project N` and include only status and start/due dates. The server never selects project client identity, descriptions, tasks, or milestones for this request; project options shown in the owner-only picker are not part of the provider payload.
