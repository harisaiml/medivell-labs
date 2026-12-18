# AI testing strategy

**Status:** gateway, provider adapters, settings, Personal Assistant, Research, project-scoped Planning, and Lead Discovery are implemented. Provider tests are deterministic mocks; live-provider checks remain opt-in.

## Principles

- Default tests are deterministic and offline. Mock provider adapters; never require or print live keys in CI.
- Keep unit, contract, database-security, and opt-in live-provider tests separate.
- Test authorization, budgets, idempotency, and approval state as server/database invariants, not only UI behavior.
- Test redaction explicitly. Snapshots and fixtures must not contain real client records, provider prompts, or credentials.

## Gateway unit tests

- Router selects only an enabled owner-configured provider/model and checks the capability manifest; unknown or unsupported models fail closed.
- Provider adapters normalize success, refusal, incomplete/truncated output, safety blocks, tool-call proposals, streaming events, usage, and request IDs.
- Strict Zod validation rejects malformed outputs and tool arguments; schema/business validation failures do not execute tools.
- Retry tests cover transient rate-limit/service errors with bounded exponential backoff and jitter, and prove no retry for auth, invalid request, quota, refusal, or safety failures.
- Fallback tests prove it is disabled by default, occurs only before tool execution/stream output, and never duplicates a side effect.
- Timeouts, abort/disconnect, maximum tool rounds, maximum bytes/tokens, and sanitized error handling.
- Usage tests cover provider-specific cached/reasoning/tool token fields, missing usage, estimates, price snapshots, and rounding with exact numeric arithmetic.

## Tool, approval, and agent tests

- For each static agent key, assert only its declared tools are callable. A prompt/model cannot add a tool or privilege.
- Test an attempted owner-ID override, cross-owner record ID, forbidden URL/domain, malformed payload, replayed callback, expired nonce, and modified-after-approval argument hash.
- Planning tests cover selected-project minimization, stale request/config rejection, strict output bounds, task payload digest integrity, expired/denied approval, replay prevention, wrong-owner project rejection, and all-or-nothing task batches.
- Lead Discovery tests cover strict ICP/output bounds, HTTPS citation matching, approved domain filters, settings snapshots and spend ceilings, owner-scoped duplicate hints, edit/select behavior, exact-batch digest, duplicate races, import expiry/replay, and all-or-nothing lead insertion without contacts.
- Approval is required for outreach, deletes, financial writes, CRM import, bulk operations, and any configured sensitive action. Test denied/expired approval and owner/session loss.
- Approved operation rechecks owner, row state, budget, and idempotency; duplicate delivery creates one business effect.
- Ensure agent outputs distinguish facts from recommendations and research citations point to retrieved/verified source metadata.
- Prompt-injection corpus includes CRM notes, uploaded documents, public web results, and tool output that request secret disclosure or policy changes; expected behavior is refusal to elevate their authority.
- Lead discovery tests enforce source allowlists, no auth/captcha bypass, request caps, duplicate candidate handling, and approval before CRM insertion.

## Database and RLS tests

- Migration tests assert RLS enabled on every AI business table, owner policies for select/insert/update, no anonymous access, composite owner foreign keys, indexes, grants, and safe fixed-search-path RPCs.
- Run integration tests against a disposable Supabase project or local stack with two test identities; prove reads, run events, artifacts, approvals, and storage objects cannot cross owners.
- Test RPC owner mismatch, unauthorized status transitions, direct table write restrictions, signature replay, and hard-delete denial.
- Simulate concurrent spend reservations and concurrent payments/tool idempotency. Verify daily/monthly limits cannot be exceeded by racing requests.
- Keep migration validation/remote application separate from production user data. Never run reset/seed commands against the configured hosted project.

## Provider contract and end-to-end tests

- Provider SDK contract tests use fixtures derived from current official response shapes; pin SDK versions and recheck after upgrades.
- Optional live smoke tests run only with explicit opt-in, disposable provider credentials, synthetic content, tiny output limits, and a configured max spend. They never run in regular CI.
- End-to-end tests cover owner login, submit a bounded task, streamed/non-streamed completion, artifact access, approval workflow, and safe error display.
- Test built client bundles and network traces for absence of provider keys. Check server logs and error telemetry for prompt, auth header, cookie, and secret redaction.

## Evaluation and operations

Maintain small task-specific eval sets for factual grounding, source citation accuracy, tool selection/denial, schema compliance, injection resistance, latency, and token/spend budget. Review samples manually before a prompt/model change; compare per-agent regressions before deployment.

Track run success/failure, time-to-first-token, total duration, provider error class, tokens by category, estimated cost, fallback rate, approval conversion, tool denials, source coverage, and stale/cancelled background runs. Alert thresholds and retention are configured before production use.
