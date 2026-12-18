# AgencyOS — Planning Agent implementation plan

## Goal

Add an owner-triggered Planning Agent that turns a goal into a structured plan and optional project task proposal. Business writes require a separate owner approval of the exact task batch.

## Scope

- Add a `/planning` workspace entry with a goal, optional owner-written context, and optional single project selection.
- If selected, send only the project name/status/date fields and a bounded list of task and milestone titles/statuses/due dates. Exclude client identity, project descriptions, contacts, CRM, finance, workflow data, and research artifacts in this phase.
- Preview the exact provider/model, instructions, serialized input, project fields, and spend/token settings before a separate owner confirmation. Revalidate the configuration and selected project before calling the provider.
- Use existing configured structured-output gateway; no provider tools, streaming, web search, arbitrary actions, or background execution.
- Return goal, assumptions, measurable outcomes, ordered phases, risks, KPIs, and a bounded task proposal with title, description, priority, and due date. Validate with strict Zod schemas; treat supplied context and selected records as untrusted data.
- Allow saving the plan as a private artifact.
- When a project is selected, allow editing/reviewing proposed tasks before an explicit final approval. Add a minimal migration to bind the exact serialized task batch to an owner/run/project approval and a one-time transactional RPC to create tasks and mark the approval consumed. Recheck owner, project, status, expiry, payload digest, fields, and task count in the server/database boundary. No proposal means no task write.
- Keep the existing assistant, research, provider adapters, and generic task actions unchanged except for shared navigation and new isolated planning modules.

## Security and limits

- Require the authenticated owner for preview, generation, artifact save, and task approval/execution. Derive owner identity from the server session.
- Do not allow model-selected project IDs; bind the optional project to the owner's selected project and its revalidated snapshot.
- Cap context length, selected project rows, output size, task count (20 maximum), provider calls (one), timeout, tokens, and spend using existing gateway configuration.
- Use idempotency and a one-time database transition to prevent duplicate approved task batches. Task creation must be all-or-nothing.
- No finance/CRM reads, outreach, project creation, task updates/deletes, multi-project batches, arbitrary model tools, or custom automation.

## Expected files

- New `/planning` route and `src/features/planning/{actions,domain,queries,server-payload}.ts` with accessible form, preview, result, and task approval UI.
- Small AI gateway/registry extension only if required for the planning input/output contract; use `runConfigured` rather than changing its provider semantics.
- One checked-in migration for a digest-bound, one-time task-batch approval/execution path and matching database types.
- Focused tests for request validation, project scoping/field minimization, stale confirmation, output validation, artifact ownership, approval digest, replay prevention, owner scoping, and atomic task creation.
- Update `docs/AGENT_SPECIFICATIONS.md`, `docs/AGENT_TOOL_PERMISSIONS.md`, `docs/AI_GATEWAY.md`, `docs/AI_SECURITY.md`, and `docs/PRODUCT_SPEC.md`.

## Validation and release

- Mock provider calls; run focused and full tests, lint, typecheck, production build, `git diff --check`, and a security/regression review.
- After local validation, apply only this checked-in migration to the configured Supabase project; verify RLS, grants, function search path/owner checks, atomicity behavior, and migration ledger. Skip unrelated Vault changes and report blockers.
- Use a dedicated `codex/` branch, a feature-scoped conventional commit, and a draft PR stacked on the approved Research Agent branch. Never commit to `main`.

## Approval boundary

This plan covers an isolated project-scoped Planning Agent plus optional, separately approved task creation. Implementation starts only after explicit approval of this plan.
