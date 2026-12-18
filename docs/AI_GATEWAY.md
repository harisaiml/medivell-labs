# AI Gateway

**Status:** gateway foundation, manually invoked read-only Personal Assistant, public-source Research Agent and Lead Discovery Agent, and project-scoped Planning Agent are implemented. Provider calls require an owner-reviewed preview and explicit confirmation. Planning tasks and Lead Discovery CRM imports each require separate digest-bound owner approvals and one-time atomic execution. There is no public AI endpoint or background agent runner.

## Contract

All calls originate on the server. The gateway accepts an authenticated, validated task request, resolves a static agent policy and owner-editable model configuration, performs a budget preflight, routes to an adapter, validates the result, and records usage. Feature routes must not instantiate provider SDKs directly.

Provider-neutral concepts:

```ts
type ProviderId = "openai" | "gemini";
type AgentKey = "research" | "planning" | "lead_discovery" | "assistant";

type GatewayRequest<T> = {
  runId: string;
  agent: AgentKey;
  input: AgentInput;
  outputSchema: z.ZodType<T>;
  tools: AllowedTool[];
  mode: "complete" | "stream";
  signal?: AbortSignal;
};

type GatewayResult<T> = {
  output: T;
  provider: ProviderId;
  model: string;
  providerRequestId: string | null;
  usage: NormalizedUsage;
  continuation?: ProviderContinuation; // opaque, adapter-owned
};
```

Types are illustrative, not a committed API. Runtime schemas and dependency direction are decided during implementation planning. Provider-specific continuation payloads remain opaque so the common contract does not discard required tool-call signatures or response state.

## Provider adapters

- OpenAI adapter uses the current official Node/TypeScript SDK and Responses API for text, structured output, tool calls, and server-sent-event streaming.
- Gemini adapter uses the current official Google GenAI SDK/API. The documented Generate Content methods provide normal and streaming responses; function declarations and JSON-schema output are provider-specific request mappings.
- Each adapter maps provider errors to a small internal taxonomy: invalid request, authentication/configuration, rate limit, quota/spend cap, timeout, transient service, refusal/safety, incomplete output, and unknown.
- Keep adapters independent. Do not make provider A's response format or SDK objects part of feature modules.
- Normalize text, structured values, tool-call proposals, finish state, token usage, latency, and provider request IDs. Preserve only the minimum provider-specific continuation needed to complete a tool cycle.
- Validate every structured result with the exact feature Zod schema after provider parsing. Handle refusal, missing candidate, truncation, malformed data, and safety blocks as explicit outcomes.

The gateway pins the official `openai` 7.74.1 package and `@google/genai` 3.9.0 package. Both require Node.js 22 or later, so `package.json` sets `engines.node` to `>=22`. Provider calls use these official SDKs and remain server-only.

Use `runConfigured` for structured results and `runConfiguredStream` for text streams. Both require the authenticated owner session, an enabled database configuration, a matching verified model capability, saved pricing rates with effective date and HTTPS source, and a run idempotency key. The pricing snapshot comes from the owner configuration returned by `start_ai_run`; callers cannot supply or override rates. The gateway starts a run and reserves the configured maximum cost before contacting a provider, then settles reported usage (or the reserved cap if streaming usage is unavailable). Partial/cancelled streams release unspent reservations. Provider retries are bounded to one retry for normalized transient completion errors; streams are not retried after output begins. Provider fallback is disabled.

The owner-only `/analytics` view reports bounded usage, reservations, and run metadata; it does not expose prompts or outputs. All four agents remain owner-invoked through authenticated workspace pages. There is no public HTTP endpoint.

`/assistant` first prepares a preview without calling the provider. It displays the configured provider/model, fixed assistant instructions, and exact JSON input as escaped text. A separate owner confirmation is required to proceed. On confirmation, the server re-fetches selected records under the owner session and rebuilds the payload; a digest binds confirmation to the provider, model, instructions, and exact serialized input. The gateway also verifies the selected provider/model against its transactionally loaded configuration. The owner may select up to ten CRM leads; the server projects only company name, website, industry, country, source, requested services, and status. The owner may select up to five projects; only anonymized labels, status, and start/due dates are included. Project names and IDs, client identity, descriptions, tasks, and milestones are excluded. Responses remain in-session unless the owner chooses to save a private Markdown artifact. A short server-side rate limit and the gateway's idempotency key prevent rapid duplicate provider runs.

`/research` prepares a public-only question and optional geography, industry, service, time window, and allowed domains without contacting a provider. Its confirmation digest includes the exact request and current model, pricing, token limits, timeout, and run cap; `start_ai_run` rechecks those settings before execution. Research is OpenAI-only and uses one Responses API request with hosted `web_search`, `tool_choice: required`, low search context, and at most three search calls. No business records or saved artifacts enter this request. URL citations are normalized to HTTPS links and rendered as escaped text plus links. The owner may save a private report artifact. Search prices and token usage are estimates; search-result token volume is variable, so the configured run cap is a preflight/reservation value rather than a guaranteed provider billing ceiling.

`/planning` previews a goal, optional owner context, and optionally one selected project. The provider receives only the goal/context plus the selected project name/status/dates and at most 30 milestone and 50 task title/status/date/priority summaries; CRM, client identity, project descriptions, finance, workflow, and artifact contents are excluded. A request digest binds the preview to the selected project snapshot and current model/pricing/token settings. Planning uses one configured structured-output request and may save a private JSON artifact. Proposed tasks are owner-editable; no task changes occur until a separate confirmation creates a short-lived approval row bound to the canonical JSON payload and selected project. `apply_approved_task_batch` locks and verifies that approval, rechecks the owner/project/digest, inserts all tasks in one transaction, and marks the approval executed so it cannot be replayed.

`/lead-discovery` previews the owner's industry, geography, services, exclusions, optional allowed public domains, model, and search cost. After explicit confirmation, OpenAI hosted web search makes at most three calls and returns up to 10 Zod-validated candidates. Candidate evidence URLs must match HTTPS citation annotations. CRM names and websites are queried only after provider completion to show owner-scoped duplicate hints; no CRM records are sent to the model. The owner may edit and select non-duplicates, then confirm a second time to import. `import_approved_lead_discovery_batch` checks the exact payload digest, approval expiry, owner, and current duplicate state inside a transaction, inserts business-only leads, and marks the approval executed. No contacts or outreach are created.

## Model routing and capabilities

Use a static TypeScript agent registry for tools, output schemas, maximum runtime, and allowed capabilities. Store each agent's selected provider and model ID in an owner-scoped configuration row. An optional fallback must be separately enabled for that agent and task class. Model IDs are never guessed from a marketing name; configure only IDs verified in the official model catalog and in the account that owns the API key. Keep a capability snapshot/validation date with the selection and require an explicit owner choice—no default model is proposed here.

At request time verify that the requested model supports the operation's required capabilities (text, JSON-schema output, functions, streaming, context/output limits). A model not matching the manifest is unavailable, not silently downgraded.

The Research slot additionally requires a model explicitly marked for hosted web search, an OpenAI provider selection, and an owner-entered web-search price per call. Gemini search is not enabled because its per-query billing behavior is not covered by the same returned-call accounting.

## Tools and structured outputs

Provider tool calls are untrusted proposals. The gateway returns them to an application-owned dispatcher that:

1. Confirms the tool is in the agent's static allowlist.
2. Parses arguments with a strict Zod schema and rejects unknown fields.
3. Resolves the current session/run owner on the server; never accepts an owner ID from model arguments.
4. Reads or writes through narrow domain services, not arbitrary SQL or generic CRUD.
5. Creates an approval request for sensitive or mutating operations.
6. Rechecks ownership and current business state when an approved action executes.
7. Applies an idempotency key and records the result to prevent duplicate effects.

Limit tool rounds, total tokens, elapsed time, output bytes, and total provider calls. Disable parallel tool calls initially; add concurrency only after each tool's idempotency and approval semantics are proven.

## Streaming

Expose streaming through an authenticated server endpoint as an application-owned SSE event protocol, not provider event passthrough. Normalize `text.delta`, `status`, `tool.proposed`, `usage.final`, `completed`, and sanitized `error` events. Do not stream a privileged write or treat partial structured output as valid. Abort provider work when a client disconnects when the provider SDK supports cancellation. Record final usage only when the provider returns it; mark missing values as estimated.

## Timeouts, retries, and fallback

- Set explicit per-agent wall-clock, connection, and provider response limits; propagate `AbortSignal`.
- Retry only bounded transient failures (for example rate-limit or service-capacity errors), with exponential backoff, jitter, and provider retry-after guidance. Do not retry invalid input, auth failures, quota/spend exhaustion, safety blocks, or refusals.
- Choose one retry layer. If an SDK retries internally, configure the gateway's attempt budget to avoid multiplicative retries.
- Do not automatically retry a tool action. Tool writes require idempotency and state revalidation.
- Allow provider fallback only before any tool has executed and only when the task is safe to re-run under the second provider. Never replay a side effect to a second provider. Do not switch providers after sending any stream content to the owner.
- Keep errors returned to UI generic and actionable. Internal logs keep a normalized code and provider request ID, not API keys or raw prompts.

## Usage, cost estimates, and spending controls

Normalize prompt/input, output, cached, reasoning/thinking, and provider tool token counts when available. Store integer token counts and provider identifiers. Estimate provider spend using a versioned price snapshot (USD rates, effective date, source URL, model ID, input/output/cache/tool categories). Treat the result as an estimate; reconcile against provider billing separately. Do not convert this provider cost to client billing currencies without an explicit exchange rate.

Before calling a provider, reserve the configured per-agent, per-run, and owner daily/monthly budget in one concurrency-safe database transaction. Stop before the provider request if the reservation would exceed a limit. On completion, settle the reservation using reported usage; if usage is unavailable, settle conservatively against the approved cap and label it estimated. Record retries as separate attempts but charge/settle each actual provider response once using a unique provider request/idempotency key.

Expose owner-only usage views by date, agent, provider, model, tokens, estimated USD, failures, and budget. No unbounded or mixed-currency aggregate.

## Model catalog snapshot (not defaults)

On 2026-12-15, the official OpenAI model page listed `gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`, and `gpt-6-luna`. The official Gemini model page listed `gemini-4-carbon`, `gemini-4-neon`, and `gemini-4-hydrogen`. These IDs are examples from documentation, not configured AgencyOS defaults and not proof of key-level access. Recheck model names, endpoint compatibility, supported capabilities, availability, billing, and current provider terms immediately before configuring or deploying a default.
