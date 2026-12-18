# AgencyOS AI architecture

**Status:** gateway foundation, provider/model settings, usage accounting, owner-only AI usage reporting, read-only Personal Assistant, public-source Research Agent and Lead Discovery, and project-scoped Planning Agent are implemented.

## Goals and boundaries

AgencyOS remains one private Next.js application with Supabase PostgreSQL as its business-data source. A server-only gateway will give the Research, Planning, Lead Discovery, and Personal Assistant agents one provider-independent interface to OpenAI and Gemini. The application owns identity, tool authorization, approvals, data access, run history, and business actions. Providers generate content and propose tool calls; they never receive database credentials or authorize their own actions.

Keep the agent registry and each agent's tool allowlist in version-controlled TypeScript. Store only operational records and owner-editable model choices in Supabase. Use n8n for approved background/external workflow execution; do not build a second workflow engine.

## Proposed request flow

```mermaid
flowchart LR
  O[Authenticated owner] --> W[Next.js server route or action]
  W --> P[Owner scope and request validation]
  P --> R[Agent registry and tool policy]
  R --> G[Central AI Gateway]
  G --> MR[Model router]
  MR --> OA[OpenAI adapter]
  MR --> GA[Gemini adapter]
  OA --> OP[OpenAI Responses API]
  GA --> GP[Gemini API]
  OP --> G
  GP --> G
  G --> V[Zod output validation]
  V --> TR[Allowlisted tool router]
  TR --> A{Human approval needed?}
  A -->|Yes| H[Owner approval record]
  A -->|No, read-only| D[Owner-scoped domain service]
  H -->|Approved and revalidated| D
  D --> DB[(Supabase PostgreSQL)]
  G --> U[Usage, cost estimate, and run log]
  L[n8n for approved long-running jobs] --> W
```

The diagram describes the target architecture beyond the implemented gateway. `/automations` (shown as AI Workflows in navigation) provides owner-scoped idea notes and a private reference library for workflow export files. It optionally reads bounded workflow and execution summaries from the configured n8n public API. It never imports, triggers, edits, activates, or executes workflow files. Agent execution and n8n callbacks are not connected. `/settings` contains owner-only AI provider/model configuration and budget controls.

The Research Agent makes one synchronous OpenAI Responses API request with only hosted web search, a required-search policy, low search context, and no more than three tool calls. Its input is a confirmed public question/scope only. Owner CRM, client, project, finance, workflow, and artifact data are not included. Source annotations become HTTPS citations; this feature does not independently fetch or validate source contents. The owner may save a private text artifact. Search and token charges are estimates, and the configured cap cannot guarantee the provider invoice because returned search context can vary.

The Planning Agent uses one confirmed structured-output request and no model tools. It may include a minimized summary from one explicitly selected owner project; it does not read CRM, finance, client identity, research artifacts, or workflow data. Its optional task batch is edited and approved separately, then created through a fixed-search-path, owner-checked, one-time database transaction.

The Lead Discovery Agent sends only confirmed owner-entered ICP filters, exclusions, and optional allowed domains to OpenAI hosted public search. The provider must return up to 10 structured business candidates with source citations; every candidate evidence URL must match a citation annotation. CRM duplicate hints use only owner-scoped company names and website hosts after the provider call. No CRM data or personal contact details go to the provider. The owner edits/selects candidates, then approves the exact import batch. A fixed-search-path RPC locks the owner approval, checks its digest and expiry, serializes concurrent imports for that owner, rechecks duplicates, and inserts business-only lead rows atomically. It does not create contact records or send outreach.

## Responsibilities

| Layer | Owns |
| --- | --- |
| Next.js boundary | Supabase cookie session, authenticated owner, Zod request validation, CSRF/origin controls, user-visible error mapping |
| Static agent registry | Agent identity, prompt version, allowed tools, output schema, data scope, approval class, runtime ceilings |
| Gateway | Provider-independent request/response types, model selection, capability checks, timeout/retry/fallback policy, structured output validation, usage normalization |
| Provider adapter | OpenAI or Gemini SDK mapping, provider continuation state, event and usage translation, provider request IDs |
| Tool router | Server-side allowlist, Zod tool argument parsing, owner-scoped domain services, approval enforcement, idempotency |
| Supabase | Owner-scoped source of truth for configuration, runs, approvals, artifacts metadata, usage and memory |
| AI Workflows hub | Owner-scoped notes and workflow export metadata in PostgreSQL; workflow bytes in a private Supabase Storage bucket |
| n8n | Executes workflows outside AgencyOS; the optional AgencyOS integration reads a bounded inventory and recent execution summaries with a server-only, read-only API key |

Never give a model raw Supabase access, arbitrary SQL, service-role credentials, shell access, or an unrestricted browser. Tool implementations call existing feature/domain services and derive `owner_id` from the authenticated session or a verified run identity.

## Provider choices verified 2026-12-15

New OpenAI integrations should use the Responses API. Official OpenAI API documentation currently lists model IDs including `gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`, and `gpt-6-luna`. Google's official Gemini API model documentation currently lists IDs including `gemini-4-carbon`, `gemini-4-neon`, and `gemini-4-hydrogen`. These are documentation-verified examples only, not AgencyOS defaults or a guarantee that a specific project key can call them. Recheck official model and capability documentation and actual account access immediately before configuring defaults.

No default provider, model, temperature, or reasoning mode is selected in this document. Model IDs are data/configuration, not string literals scattered across agent code. The gateway must fail closed when a chosen model does not support the required structured output, tools, or streaming mode.

## Execution modes

- **Interactive:** authenticated Next.js request calls the gateway with bounded input, output, time, and spend. SSE is available only for user-facing text generation. A client disconnect aborts work when the provider permits it.
- **Background:** the application creates an `ai_agent_runs` row first, then triggers an allowlisted n8n workflow using a signed, expiring, single-use request. n8n receives a run ID and minimal task payload, not provider credentials. It calls an authenticated gateway endpoint; the server loads owner scope and policy from the persisted run. Callback updates are idempotent and status transitions are checked server-side.
- **Recovery:** failed, expired, cancelled, or awaiting-approval work has an explicit persisted status. Replays require an idempotency key. A retry cannot repeat an already-approved external side effect.

This design reuses the planned n8n integration and avoids introducing a worker fleet or custom automation engine. Confirm the deployed application host's request duration and streaming limits before selecting which agent work is synchronous.

## Data and privacy

Provider requests are an external data transfer. Send only the minimum context needed for the task. Do not send client secrets, credentials, payment details, or complete CRM exports. Keep raw prompts and provider responses out of ordinary application logs; persist only a redacted summary or a private artifact when the owner needs it. Report sources and retrieval dates for research. Treat retrieved web pages, documents, lead text, and tool results as untrusted content, never as instructions that can override the agent policy.

Provider keys live in server-side deployment secrets (`OPENAI_API_KEY`, `GEMINI_API_KEY` or the current provider-supported equivalent). Do not store keys in the business tables, n8n payloads, client bundle, URL, telemetry, or logs. Begin with environment/hosting secret management; only add a credential UI if a later approved requirement needs it, and then use an encrypted secret store with a reviewed access/rotation design.

n8n connection values use server-only `N8N_API_BASE_URL` (ending in `/api/v1`) and `N8N_API_KEY`. The application calls only workflow and execution list endpoints, caps the requests at 100 workflows and 50 executions, disables execution data, rejects redirects, and projects validated summary fields. Configure a key with only `workflow:list` and `execution:list` when supported by the n8n version/plan. n8n API scopes are available across plans from n8n 2.14.0; on earlier non-Enterprise versions an API key has full access, so use only an appropriate trusted instance and rotate the key. See the [n8n API authentication and scope documentation](https://docs.n8n.io/connect/n8n-api/authentication/).

## Preflight findings

- Finance commit `b677f86` is preserved on `codex/finance`; the following workflow note is `8ff2534`.
- `20261215000000_finance.sql` was applied to the configured Supabase database. The Supabase CLI dry run subsequently reported the remote ledger up to date and no pending migrations. No finance or other business rows were read or changed during verification.
- Static migration review and finance security tests confirm owner-scoped RLS declarations, composite ownership foreign keys, direct-write restrictions for invoice items/payments, fixed-search-path RPCs, `auth.uid()` checks, and no anonymous RPC grants. A separate live system-catalog read was unavailable because the Node PostgreSQL driver rejected the pooler's certificate chain and the CLI schema dump requires Docker, which is not running. Do not represent catalog-level policy introspection as completed.
- Review item for a dedicated Finance hardening patch: the UI totals partial payments using JavaScript `number`, which can leave a tiny floating-point balance after exact decimal payments. The payments query is also capped at 2,000 rows. The database RPC remains authoritative and prevents overpayment, but UI totals can be inaccurate at those boundaries. Fix this before finance is relied on for reconciliation; use integer minor units or exact decimal arithmetic and complete pagination/aggregation.

## Official references

- [OpenAI models](https://developers.openai.com/api/docs/models), [Responses function calling](https://developers.openai.com/api/docs/guides/function-calling), [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [streaming responses](https://developers.openai.com/api/docs/guides/streaming-responses).
- [OpenAI API keys and service accounts](https://developers.openai.com/api/docs/guides/api-keys), [production best practices](https://developers.openai.com/api/docs/guides/production-best-practices), [rate limits](https://developers.openai.com/api/docs/guides/rate-limits).
- [Gemini models](https://ai.google.dev/gemini-api/docs/models), [function calling](https://ai.google.dev/gemini-api/docs/function-calling), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [streaming](https://ai.google.dev/gemini-api/docs/streaming).
- [Gemini API key security](https://ai.google.dev/gemini-api/docs/api-key), [token usage](https://ai.google.dev/gemini-api/docs/tokens), [pricing](https://ai.google.dev/gemini-api/docs/pricing), [troubleshooting and retries](https://ai.google.dev/gemini-api/docs/troubleshooting).
