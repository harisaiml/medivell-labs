# AI agent tool permissions

**Status:** proposed policy. The four agents and their tools are not implemented.

## Policy model

Tool availability comes from the static agent registry, not the model, request body, prompt, database config, or n8n workflow. Each invocation is checked server-side against the current owner session/run, the agent allowlist, a strict Zod argument schema, data classification, and approval requirement. Use narrow tools with one business purpose. Never expose general Supabase CRUD, arbitrary SQL, arbitrary URL fetch, shell commands, secrets, or raw service credentials.

`owner_id` is taken from the authenticated session or verified background run. It is never an argument the model can set. Every database query scopes by that owner and remains protected by RLS. A signed n8n callback can continue only the exact persisted run and cannot choose a different agent, owner, provider, or tool set.

## Permission matrix

| Agent | Read | Create | Approval required |
| --- | --- | --- | --- |
| Research | Approved public sources; specifically selected owner context/artifacts | Research report artifact | Any internal write; no CRM or finance write is allowed in the initial specification |
| Planning | Owner-scoped summaries of CRM, projects, finance, and approved research as needed | Plan artifact and proposed task batch | Create/modify tasks; all other writes are denied until separately approved |
| Lead Discovery | Owner-approved public source list; limited CRM duplicate-match fields | Candidate/review artifact | Import any candidate into CRM; outreach and restricted-source collection are disallowed |
| Personal Assistant | Owner-scoped CRM, client, project, finance, automation, and artifact queries needed to answer | Briefing or action proposal artifact | Any mutation, outreach, deletion, or financial action; financial mutation remains out of initial agent scope |

## Approval-gated actions

Approval is mandatory before sending any outreach, deleting or archiving records, changing invoices/payments/expenses or other financial data, importing candidates, bulk changes, or other consequential external/business side effects. The owner must see the exact target records and validated action preview. Approval is tied to a canonical proposal hash, owner, run, tool, and expiry; changing arguments invalidates approval. On execution, AgencyOS rechecks the owner's authorization, target ownership, current row state, budget, and idempotency key. An approval authorizes one narrowly scoped operation, not later model calls.

Never ask for approval through untrusted retrieved text or an agent-generated “yes”. Only a direct owner action in the authenticated UI (or a separately verified owner-confirmation channel explicitly designed later) can approve. Record approved/denied/expired status and the time, but avoid retaining unnecessary sensitive arguments in event logs.

## Tool families

- **Read tools:** fixed-schema list/get/summary operations with date range, row count, and field limits. Parameterized filters only. Paginated results disclose truncation.
- **Research tools:** approved search/retrieval connectors with an explicit public-source policy, per-domain allowlist/denylist, request rate caps, response-size caps, URL validation, and source metadata. Retrieved content is untrusted.
- **Artifact tools:** create or fetch a private artifact by owner/run/ID. No arbitrary storage path or public bucket access.
- **Task tools:** propose a task batch; a separate application operation can create approved tasks. The model cannot approve its own proposal.
- **CRM tools:** duplicate check and candidate validation; separate owner-approved import operation. No outreach tool exists in the initial release.
- **Finance tools:** read-only calculations based on database numeric values, with currency grouping and source timestamp. No AI tool creates or edits invoices, payments, or expenses initially.

## Limits and audit

Apply per-run limits for provider calls, tool rounds, elapsed time, input/output tokens, result rows/bytes, network domains, and estimated spend. Log run ID, agent/version, tool name, allow/deny decision, approval ID, target record IDs, result code, and latency. Redact prompt content and sensitive tool arguments. A tool denial is a normal structured outcome; the model may not retry using an unapproved substitute.
