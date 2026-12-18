# Proposed AI database schema

**Status:** gateway, provider settings, owner AI usage dashboard, safety records/artifacts, Research, Planning, and Lead Discovery approval infrastructure are implemented. Gateway tables are in `20261215044852_ai_gateway.sql`; provider pricing fields are in `20261215054825_ai_provider_settings.sql`; safety records and private artifact storage are in `20261216121223_ai_safety_foundation.sql`; exact-batch task approvals are in `20261218052031_planning_approved_task_batches.sql`; Lead Discovery's one-time CRM import RPC is in `20261218062757_lead_discovery_import.sql`. Persistent AI memory remains design-only.

## Design rules

- Supabase PostgreSQL remains the only business-data source. AI is an application feature, not a second store.
- Every exposed table has `owner_id` referencing `profiles(id)`, `ENABLE ROW LEVEL SECURITY`, and owner policies. Child references use composite `(parent_id, owner_id)` foreign keys and unique `(id, owner_id)` keys.
- No API key or secret value belongs in a table. Deployment secrets supply provider credentials. Database model configuration stores provider/model identifiers and secret *names* only if a later need justifies it.
- Store token counts as integer/bigint. Store provider cost estimates as exact `numeric` and label them as estimates with an immutable price snapshot and source. Use USD for provider spend; never mix it with an AgencyOS invoice currency.
- Avoid storing raw prompts/responses by default. Persist redacted run metadata, typed outputs the owner wants to keep, citations, and private artifact paths.

## Proposed tables

### `workflow_notes` and `workflow_assets`

The AI Workflows page stores owner sticky notes and metadata for text workflow exports. Files are kept in the private `agency-workflow-library` Storage bucket under an owner UUID path. The bucket accepts JSON, YAML, Markdown, and plain text up to 2 MB; workflow files are references only and are never imported or executed. Table and Storage RLS policies both restrict access to the signed-in owner.

### `ai_agent_configs`

Owner-editable configuration for the fixed code registry, not arbitrary executable agents.

- `id`, `owner_id`, `agent_key` constrained to `research`, `planning`, `lead_discovery`, `assistant` (unique per owner).
- `provider` constrained to supported providers; `model_id` text; optional `fallback_provider`/`fallback_model_id`; capability verification timestamp/source.
- `enabled`; `max_input_tokens`, `max_output_tokens`, `timeout_ms`, `max_tool_rounds`; optional `daily_budget_usd` and `monthly_budget_usd` numeric limits.
- No prompt body, provider credential, tool permissions, service role, or arbitrary system instructions.

### `ai_agent_runs`

One record for each requested agent job.

- `id`, `owner_id`, `agent_key`, optional self-reference `parent_run_id`, `status` (`queued`, `running`, `awaiting_approval`, `succeeded`, `failed`, `cancelled`, `expired`).
- Provider/model and registry/prompt/schema versions actually used; request source, idempotency key, optional background correlation ID.
- `created_at`, `started_at`, `completed_at`; normalized `error_code`; a short redacted `summary`; optional input digest, not raw input.
- Unique `(owner_id, agent_key, idempotency_key)` where idempotency key is present; owner/status/time and parent indexes.

### `ai_run_events`

Append-only, redacted lifecycle and tool decision events.

- `id`, `owner_id`, `run_id`, monotonic `sequence`, event type, event timestamp, small redacted JSON metadata.
- Composite run/owner foreign key; unique `(run_id, sequence)`; no API keys, raw prompts, provider headers, or full client records.
- Retention window and deletion/purge strategy defined before launch.

### `ai_usage_events`

One row per provider attempt/response, including retries as separate attempts.

- `id`, `owner_id`, `run_id`, provider, model, attempt number, provider request ID.
- Input, output, cached, reasoning/thinking, and tool-use token counts as nullable integers where provider reports them.
- `estimated_cost numeric(18, 8)`, `currency_code` fixed to USD for provider usage, `pricing_snapshot jsonb`, `cost_is_estimate`, `recorded_at`.
- Unique idempotency/provider-attempt key so retries are not accidentally double-settled; owner/run/time indexes.
- Pricing snapshot fields include effective date, rate source URL, model ID, unit, and used input/output/cache categories. Never retroactively recalculate historical cost when provider rates change.

### `ai_approval_requests`

Human gate for a proposed action.

- `id`, `owner_id`, `run_id`, tool/action name, proposed target IDs, canonical argument hash, concise redacted preview, and `status` (`pending`, `approved`, `denied`, `expired`, `executed`).
- Created/expiry/decision/execution timestamps, idempotency key, and result reference.
- Approval is owner-visible, one-use, expiring, and bound to the exact arguments and current record versions. The execution service rechecks all state and ownership.
- Planning and Lead Discovery store a bounded exact JSON proposal payload alongside the digest. Their fixed-search-path RPCs revalidate owner, action, status, expiry, digest, and targets before one transaction and mark successful approvals `executed`.

### `ai_artifacts`

Metadata for owner-requested research, plans, and briefings stored in a private Supabase Storage bucket.

- `id`, `owner_id`, `run_id`, artifact type, title, MIME type, private object path, content hash, schema version, source references/citations, created time, optional retention expiry.
- Composite run/owner reference; private storage policies derive owner from the path/metadata and use authenticated access only. Do not expose public object URLs.

### `ai_memories` (later, only if approved)

Small, attributable, owner-visible facts used across runs; not free-form hidden model memory.

- `id`, `owner_id`, agent key or shared-safe scope, memory type, content, source run/artifact, reviewed flag, created/updated/expiry timestamps.
- Initial release should not add vector extensions. Start with explicit selected artifacts and ordinary indexed search; add embeddings only after retrieval testing and a privacy/cost review.
- No autonomous persistent memory writes. Owner can inspect, correct, and delete records.

## Access and lifecycle

The server creates run and usage metadata after authentication. For the first version, browser clients read only owner-safe run/approval/artifact views through RLS; privileged state transitions are made by narrow server functions/actions with Zod and owner checks. RLS is still required and remains defense in depth. Never depend on the service-role key for normal AI operations.

Long-running n8n callbacks use a random, expiring correlation token or an HMAC-signed request bound to `run_id`, timestamp, nonce, and payload hash. Store only its digest where persisted, compare in constant time, reject replay, and never accept a callback-supplied owner. Consider an `ai_agent_runs` status transition RPC with a fixed search path, explicit run-owner validation, and a narrowly granted execute role.

The gateway, provider-settings, safety foundation, task approval, and lead import migrations are applied and verified against the configured Supabase migration ledger. Persistent memories remain design-only until their feature plan is approved.
# AI safety foundation schema

The safety migration adds owner-linked `ai_run_events`, `ai_approval_requests`, `ai_artifacts`, and `ai_handoff_callbacks`. Each run record uses a composite `(run_id, owner_id)` foreign key. RLS is enabled on every table; callback tokens are not selectable by client roles. `decide_ai_approval` permits one owner decision before expiry. `receive_ai_handoff_callback` atomically consumes a hashed one-use token and inserts only a receipt event. The `ai-private-artifacts` Storage bucket is private and restricted to owner-prefixed object paths. Signed handoff envelope creation records an issuance event but never executes or posts a workflow. Planning task creation and Lead Discovery CRM imports use separate RPCs bound to exact, owner-approved payloads.
