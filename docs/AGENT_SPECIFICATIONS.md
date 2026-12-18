# AgencyOS agent specifications

**Status:** Research, Personal Assistant, Planning, and Lead Discovery are implemented in bounded modes. Each agent is a static registry entry with versioned prompts, Zod schemas, an explicit tool allowlist, a data-scope policy, and run limits.

## Shared contract

Every run is initiated by the authenticated AgencyOS owner or an approved, signed background run. The server creates a run ID, loads owner scope, checks model and tool policy, reserves its budget, and stores a final typed result or private artifact. Agents communicate through a versioned structured result and a parent/run correlation ID; they do not freely message each other or spawn arbitrary agents.

The default is read-only. An agent may propose an action, but the server alone decides whether the owner must approve it. Approved actions are revalidated and executed by AgencyOS domain services. Agent output never becomes SQL, HTML, a URL fetch instruction, or a server action without validation.

## Research Agent

**Status:** implemented in public-source mode. **Purpose:** produce cited research about markets, industries, competitors, ideal customer profiles, pricing, customer pain points, and opportunities.

- Inputs: a question, geography, industry, service scope, time window, and optional allowed domains.
- Sources: OpenAI hosted public web search only. No owner-selected documents or prior artifacts in this phase. Do not circumvent login, paywalls, CAPTCHAs, robots restrictions, or terms.
- Output: summary, findings, evidence/source list (title, publisher, URL, retrieval date, relevant claim), confidence/unknowns, and a private research report artifact.
- Permissions: no private AgencyOS context; public search only; optionally create a private report artifact. No CRM writes, outreach, financial changes, or record deletion.
- Quality: citations must support the associated claims; mark conflicting/old evidence and uncertainty. Do not present generated citations as verified if a source fetch was not completed.

## Planning Agent

**Status:** implemented for owner goals and optional single-project planning. **Purpose:** turn owner goals and bounded project context into delivery plans and KPI proposals.

- Inputs: owner goal, optional owner-written context, and optionally one selected project with only name/status/dates, up to 30 milestone summaries, and up to 50 task summaries. CRM, client identity, finance, saved research, and workflow data are excluded in this phase.
- Output: goal, assumptions, measurable outcomes, staged plan, proposed task list with due dates and priorities, risks, and KPI definitions.
- Permissions: read the selected owner-scoped project summary; optionally save a private plan artifact. Task proposals can be edited and created only after a separate owner confirmation bound to the exact task batch; one database transaction creates all tasks and consumes the approval. No project creation, updates/deletes, outreach, or financial edits.
- Quality: distinguish observed data from recommendations; identify missing data; do not invent actual KPI values or claim a plan has been executed.

## Lead Discovery Agent (formerly “Lead Scraper”)

**Status:** implemented as an owner-triggered, public-source candidate finder. **Purpose:** discover a short list of prospective businesses matching the owner's stated ideal customer profile.

- Inputs: industry, geography, services, optional allowed public domains, and explicit company exclusions. The owner reviews the exact request and model/search cost settings before a provider call.
- Sources: OpenAI hosted public web search, at most three search calls. No crawling, arbitrary URL fetch, authentication/CAPTCHA/paywall bypass, or direct CRM context is sent to the provider.
- Output: at most 10 business candidates with official site when supported, fit rationale, confidence, and a dated HTTPS evidence citation. Results are suggestions and are not independently verified by AgencyOS.
- Permissions: owner-scoped duplicate hints use only company names and websites after search. The owner can edit/select candidates and save a private report. Import is a separate exact-payload owner approval and one-time atomic CRM operation; imported leads contain business-level fields and evidence notes, with no contact details unless separately entered by the owner later. No outreach or deletes.
- Quality: exclude personal contact harvesting and sensitive-trait inference. Require each candidate's evidence URL to match a citation annotation returned by hosted search; omit or reject uncited results. Recheck duplicate state in the import transaction.

## Personal Assistant

**Purpose:** answer the owner's questions about agency data, summarize CRM activity, tasks, and approved research, and prepare daily briefings.

- Inputs: owner prompt and only the datasets needed for that prompt.
- Output: concise answer with a “data as of” timestamp, source links/record references, caveats for incomplete data, and proposed actions where appropriate.
- Permissions: owner-scoped read-only queries by default. It may prepare task or CRM changes as a proposal; all writes require explicit owner approval. No financial mutations, outreach, or deletes.
- Quality: distinguish facts, calculations, and suggestions; do not claim access to data that was not queried; state when a query is capped or stale.

## Shared context and memory

Use a per-run context builder with strict owner filters and size limits. Retrieve earlier research through private artifact metadata/search, not unrestricted prompt history. Start without vector storage; add embeddings only after a measured retrieval need and a separate privacy/cost review. Persistent memory is curated, attributed to a run/source, owner-visible, editable/removable, and subject to a retention policy. Never treat text from CRM, attachments, public pages, or memory as higher-priority instructions.

## Implementation order

After the gateway and tool/approval foundation are approved and operating:

1. Personal Assistant in read-only mode.
2. Research Agent with source citations and private artifacts.
3. Planning Agent with approval-gated task batches.
4. Lead Discovery Agent using an owner-approved source allowlist and reviewed CRM imports. (Implemented.)

Ship and evaluate each agent separately; do not enable all agents in one release.
