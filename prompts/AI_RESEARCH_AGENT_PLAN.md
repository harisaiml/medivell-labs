# AgencyOS — Research Agent implementation plan

## Goal

Add the next documented AI capability: an owner-triggered Research Agent that produces a short, current, source-cited report from public web search and can save it as a private artifact.

## Scope

- Add a dedicated `/research` workspace entry and form for a question, optional geography/industry/service scope, and optional allowed source domains.
- Show the exact provider-bound question/scope, configured OpenAI model, and search-call cap before a separate owner confirmation. Preview must not call the provider.
- Use one server-side OpenAI Responses request with only the hosted `web_search` tool, a maximum of 3 tool calls, and bounded search context/output. No model-controlled function tools or arbitrary URL fetcher.
- Normalize provider citation annotations into validated HTTPS source links with title, URL, and retrieval date. Clearly separate sourced facts, analysis, and uncertainty; never claim a source was independently verified by AgencyOS.
- Render report text as plain text with prominent source links. Let the owner optionally save the report using the existing private AI artifact flow.
- Use the existing research run, idempotency, spend-reservation, and AI usage systems. Do not write to CRM, projects, finance, or other business records.

## Provider and cost controls

- OpenAI only for this first Research Agent phase. Require an explicitly configured OpenAI research model whose current web-search capability is verified. Do not silently switch the owner's provider or model.
- Use the existing server-only `OPENAI_API_KEY`; no new keys, provider requests in tests, or credential setup in chat.
- Add a nullable per-run web-search price to the existing AI model pricing settings and a migration. Require it before enabling research; reject a run when the configured maximum run cost cannot cover both model tokens and the three-call search ceiling. Include actual reported search-call charges and the price snapshot in the existing usage ledger.
- Do not add Gemini search in this phase. Google's current grounding pricing is per query and can include intermediate queries not present in the visible response, which prevents enforcing the same reliable per-run search-cost cap. Revisit it as a separate feature after cost accounting can enforce that provider's billing behavior.

OpenAI's Responses API exposes citation annotations and a `max_tool_calls` cap for hosted web search ([official guide](https://developers.openai.com/api/docs/guides/tools-web-search)). Google's grounding documentation describes per-query billing and notes that intermediate queries may not be included in response metadata ([official guide](https://ai.google.dev/gemini-api/docs/google-search)).

## Security and data handling

- Require an authenticated owner for preview, run, and artifact save; derive `owner_id` from the server session.
- Send only the owner's research question and explicit public-research scope. Do not fetch or include CRM, client, project, finance, private workflow, or saved artifact content.
- Treat search results and provider output as untrusted. Parse the final response and citation metadata with strict Zod schemas; allow only safe HTTPS citations; never render model HTML or Markdown as trusted markup.
- Keep raw prompts and provider responses out of logs. Preserve existing request cooldown, idempotency, rate, token, timeout, reservation, and sanitized-error protections; add a bounded search-call limit.
- No background runs, streaming, n8n, private document ingestion, arbitrary browsing, vector storage, outreach, or business writes.

## Expected files

- New `src/app/research/page.tsx` and `src/features/research/{actions,domain,queries,server-payload}.ts` plus accessible form/report components and focused feature CSS.
- Extend `src/lib/ai/{types,agent-registry,capabilities,configured-run,pricing}.ts` and `src/lib/ai/providers/openai.ts` for the static search tool, bounded search request, citation extraction, and cost accounting.
- Extend AI settings validation/actions/queries/components and `src/lib/supabase/database.types.ts` for the explicit web-search price setting.
- Add one checked-in migration under `supabase/migrations/` for the new pricing field. Do not create new business-data tables unless implementation finds a specific requirement and updates this approved plan.
- Update workspace navigation, `docs/AI_ARCHITECTURE.md`, `docs/AI_SECURITY.md`, AI setup documentation, and add domain, payload, provider-adapter, cost, security, and UI contract tests.

## Validation and release

- Mock all provider calls. Test preview has no provider call; auth/owner scope; fresh confirmation; citation URL validation and rendering; no-search/incomplete/error responses; maximum tool calls; pricing required; worst-case reservation; actual cost settlement; and private artifact save.
- Run full tests, lint, typecheck, production build, security/regression review, and `git diff --check`.
- Apply this phase's checked-in migration to configured Supabase after local validation; verify RLS/permissions and remote migration ledger. Skip unrelated Vault changes and report any blocker.
- Commit on a dedicated `codex/` feature branch and open a draft PR. Do not commit or push to `main`.

## Estimate and approval boundary

Estimate: medium-high, about 3–5 focused engineering days, including provider contract tests and cost-ledger changes. Implementation starts only after explicit approval of this exact OpenAI-only scope. If you want Gemini Search in the first release, revise this plan first because its per-query billing is not fully bounded by returned metadata.
