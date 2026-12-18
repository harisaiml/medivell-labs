# Lead Discovery Agent — implementation plan

## Goal

Implement the next agent in the approved AI implementation order: discover a small, reviewable set of prospective businesses from public web search and let the owner selectively import them into the existing CRM.

## Scope

- Add an owner-only `/lead-discovery` workspace with an ICP form for industry, geography, services, optional approved domains, and exclusions; cap each search to 10 candidates and the existing 3-search-call ceiling.
- Show the exact minimized provider request, chosen model, search cap, and cost basis before the owner confirms a run. Recheck provider/model/pricing/settings digest on the server before calling the provider.
- Use hosted public search only. Do not crawl arbitrary URLs, bypass access controls, collect private/personal contact details, send outreach, or pass CRM records to the provider.
- Validate structured results with Zod. Each candidate needs business name, official site when supported, concise qualification rationale, confidence, a dated evidence URL, and bounded evidence summary. Show uncertainty and citations for owner review.
- After search, compare normalized website hosts and company names against a small, owner-scoped set of CRM lead fields. Return duplicate hints in the UI; never send those CRM fields to the model.
- Let the owner edit/select candidates and save the report as a private AI artifact. Import selected non-duplicates only after a separate explicit approval of the exact candidate set.
- Add a migration for a fixed-search-path, owner-checked RPC that locks and verifies the digest-bound approval, rechecks CRM duplicates, inserts only allowlisted lead fields atomically, and consumes the approval once. Keep imported leads contact-free when no suitable public business contact is available.
- Keep the agent registry static, tool-free from model perspective, with public-search permission and owner-required import approval. Reuse existing AI budget/run controls and hosted research provider integration; no n8n or custom automation engine.

## Out of scope

- Email/phone harvesting, social profile scraping, automated outreach, CRM edits/deletes, recurring/background discovery, custom crawling, arbitrary browsing, or vector storage.
- Changing the existing CRM schema or workflows beyond the approved import RPC/migration needs.

## Implementation sequence

1. Inspect current AI run, provider search, approval, CRM, and artifact paths; add feature domain schemas, scoped duplicate query, server payload builder, server actions, workspace UI, and navigation.
2. Add the migration and generated Supabase types for exact-batch CRM import; use authenticated owner checks and RLS-compatible access only.
3. Add focused tests for input/output and evidence URL validation, bounded public-search policy, duplicate normalization, approval digest/expiry/idempotency, and migration security invariants.
4. Update agent, product, security, AI, and setup documentation.
5. Run tests, lint, typecheck, production build, and diff/security review. Then apply only the checked-in migration to the configured Supabase project and verify the remote ledger, RLS, RPC search path, and grants.
6. Commit separately on `codex/ai-lead-discovery`; push and open a draft PR against the approved AI branch.

## Security and reliability checks

- Provider input contains only owner-entered ICP filters and exclusions; it excludes all CRM rows and all credentials.
- Accept only HTTPS evidence URLs without credentials; do not server-fetch provider-supplied URLs.
- Bound candidate count, source list, input/output sizes, runtime, search calls, and spend. Fail closed on stale config or malformed output.
- Import only directly owner-selected candidates from the persisted exact approved payload; revalidate URLs, field limits, current owner scope, and duplicate state in the database transaction.
- Approval replay, expiration, duplicate races, and partial import failures must not create duplicate or partial CRM records.

## Review gate

Do not implement until the owner approves this plan. Any expansion to contacts, outreach, crawling, or non-public data requires a separate plan and approval.
