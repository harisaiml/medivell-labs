# AgencyOS AI safety foundation plan

## Goal

Prepare fixed, reviewable AI run infrastructure without enabling agents or provider requests.

## Scope

- Add a static registry for the four fixed AI slots, with versioned Zod contracts, allowed data scopes, tool keys, and approval classes. Register no executable tools.
- Add a pure policy evaluator that denies unknown slots/tools and requires owner approval for every mutation.
- Add owner-scoped run events, one-use approval records, artifact metadata, and a private Storage bucket through one migration.
- Add owner review actions for approval decisions and artifact download/removal. Decisions record approval only; they never execute an action.
- Add server-only artifact creation and signed n8n handoff helpers. Use a random, short-lived, one-use callback token plus an HMAC signed outbound envelope. The callback may record a bounded receipt event only; it cannot change business records or mark an AI run successful.
- Add no agent executors, provider calls, streaming endpoint, business tools, or automated business writes.

## Data and security design

- New rows reference `ai_agent_runs` with composite `(run_id, owner_id)` foreign keys and owner RLS.
- AI run events are append-only and contain a fixed event type plus bounded metadata, never raw prompts or model output.
- Approval requests store the canonical argument hash, target IDs, and a short owner-visible preview. The owner can approve or deny once before expiry; execution remains a separate future phase.
- Artifacts allow Markdown, JSON, or plain text up to 2 MB in a private bucket. Uploads use owner paths and metadata rollback on failure; downloads use short-lived attachment URLs.
- Handoff configuration uses optional server-only `N8N_HANDOFF_WEBHOOK_URL` and `N8N_HANDOFF_HMAC_SECRET`. No production values are added. Callback authorization uses a 256-bit one-use token whose hash is stored in Supabase; callback input never sets an owner or arbitrary run status.
- No dependency or SDK changes. Existing OpenAI/Gemini adapter versions and provider settings remain unchanged. No model data leaves the application in this phase.

## Expected files

- `src/lib/ai/agent-registry.ts`, `tool-policy.ts`, `artifacts.ts`, `handoff.ts`, and their focused tests
- `src/app/api/ai/handoff/callback/route.ts`
- `src/features/analytics/queries.ts`, owner approval/artifact actions, and review components
- `src/lib/supabase/database.types.ts`
- One generated `supabase/migrations/*_ai_safety_foundation.sql`
- `src/lib/ai/env-schema.ts`, `.env.example`, AI architecture/security/database/testing docs

## Validation

- Test registry completeness, unknown-tool denial, mutation approval requirements, exact-once decisions, expiry, artifact limits/rollback, HMAC signatures, callback replay rejection, and migration RLS/grants/storage policies.
- Run full tests, lint, typecheck, and production build.
- Review that callbacks cannot write business data, choose an owner/run ID, or mutate AI run status.
- Apply the new migration to the configured Supabase project after local checks. Verify RLS, owner policies, private bucket policies, RPC grants, and the remote migration ledger. Skip unrelated Vault changes.

## Implementation status

Approved and implemented on `codex/ai-safety-foundation`; validation, remote migration apply, and review are in progress.
