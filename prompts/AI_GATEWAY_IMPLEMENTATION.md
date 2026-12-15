# Implementation plan: AgencyOS AI Gateway foundation

**Status:** proposed prompt/plan only. Do not implement until the owner explicitly approves this feature plan. Do not implement any of the four agents in this gateway phase.

## Repository starting point

- Next.js App Router, strict TypeScript, Zod, cookie-backed Supabase server client.
- Supabase PostgreSQL is the source of truth; all schema changes use migrations and owner-scoped RLS.
- Existing Finance, CRM, client onboarding, and project delivery features are modular under `src/features`.
- `/automations` and `/settings` currently render placeholders. n8n is the planned external workflow runner, but is not connected.
- Read `AGENTS.md`, `docs/AI_ARCHITECTURE.md`, `docs/AI_GATEWAY.md`, `docs/AGENT_SPECIFICATIONS.md`, `docs/AGENT_TOOL_PERMISSIONS.md`, `docs/AI_DATABASE_SCHEMA.md`, `docs/AI_SECURITY.md`, `docs/AI_TESTING_STRATEGY.md`, current provider docs, and the live migration ledger before coding.

## Phase 1 scope: gateway skeleton, no agents

1. Create `src/lib/ai/` with a provider-independent gateway contract, model router, provider registry, normalized usage/errors, and separate OpenAI/Gemini adapters. Adapt filenames to existing conventions; do not duplicate helpers.
2. Use official OpenAI TypeScript and Google GenAI SDKs after checking current API docs, SDK version compatibility, and supported model capabilities. OpenAI uses the Responses API; Gemini provider mapping must match the current official API surface. Do not use a retired API or invent model IDs.
3. Add server-only env validation for provider credentials, `.env.example` placeholders only, and tests proving no credential is imported into client modules or serialized into browser output. Ask the owner to add actual provider keys to the ignored local/deployment secret store after implementation approval; never ask them to paste keys in chat.
4. Implement completion, Zod-validated structured output, provider capability checks, bounded timeout/retry/error mapping, and a typed tool-call proposal interface. Do not register business tools, execute side effects, run agents, or expose a public endpoint in this phase.
5. Add mocked provider contract tests and gateway unit tests. No live API calls in standard test/build. Streaming must not ship until a tested authenticated SSE route and cancellation behavior are included in a separately approved scope.
6. Add no database migration unless durable AI configuration/run/usage requirements are included in the explicitly approved gateway scope. If the approved scope includes schema, design it from `docs/AI_DATABASE_SCHEMA.md`, test RLS and grants, apply the migration to Supabase after local checks, and verify the remote ledger and RLS without touching user data.

## Acceptance criteria

- All provider calls are server-only and pass through one gateway interface.
- OpenAI and Gemini adapters have focused mapping/contract tests and do not leak SDK types into feature code.
- Model choice is configuration, capability-checked, and explicitly selected; there is no silent provider/model default or fallback.
- Structured output is Zod-parsed after provider response. Provider errors are normalized and safely redacted.
- Retry/fallback behavior is bounded and cannot duplicate a tool side effect. Gateway phase executes no tools.
- Strict typecheck, lint, tests, production build, secret scan, dependency review, and security review pass.
- Docs are updated and feature is committed separately on a `codex/` branch; never push to or commit on `main`.

## Explicitly out of scope

- Research, Planning, Lead Discovery, or Personal Assistant agent execution.
- Agent tools, CRM imports, task creation, outreach, financial writes, deletes, or automatic actions.
- Custom automation/workflow engine, vector database, unrestricted web scraper, arbitrary SQL, or client-side AI SDK calls.
- Choosing a production model/default, buying provider credits, creating provider keys, or changing account billing.
- AI schema migration unless specifically included in the approved gateway scope.

## Proposed release sequence after this phase is approved

1. Gateway contracts and provider adapters (medium-high; about 3–5 focused engineering days including provider contract tests).
2. Persistent run/usage/budget schema and controls (medium-high; about 2–4 days including RLS and concurrency tests).
3. Static registry, permissions, approval records, private artifacts, and n8n handoff (high; about 3–5 days).
4. Personal Assistant read-only MVP (medium; about 2–4 days).
5. Research Agent with citations and artifact review (medium-high; about 3–5 days).
6. Planning Agent with owner-approved task batches (medium-high; about 3–5 days).
7. Lead Discovery Agent with public-source allowlists and human-reviewed CRM imports (high; about 4–7 days).

Ranges assume one developer, current app/database patterns remain usable, and provider credentials, n8n endpoint, and deployment host are made available when needed. They exclude account reviews, legal/source-permission review, provider wait time, and unplanned UI/product changes. Re-estimate after the gateway spike and host/runtime limits are confirmed.

## Review gate

Before implementation, present the exact file list, model/capability strategy, SDK versions, key setup path, provider data-sharing implications, streaming decision, migration decision, test plan, complexity estimate, and known Finance hardening follow-up. Wait for explicit approval. Then implement only the approved scope.
