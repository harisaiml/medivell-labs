# AgencyOS agent specifications

**Status:** Research and Personal Assistant are implemented in bounded read-only modes. Planning and Lead Discovery remain planned. Each agent is a static registry entry with versioned prompts, Zod schemas, an explicit tool allowlist, a data-scope policy, and run limits.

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

**Purpose:** turn owner goals and business context into service positioning, offers, acquisition strategy, marketing roadmaps, weekly plans, and KPI proposals.

- Inputs: owner question, selected CRM/project/finance summaries, and relevant approved research artifacts.
- Output: goal, assumptions, measurable outcomes, staged plan, proposed task list with owners/dates/links, risks, and KPI definitions.
- Permissions: read only the minimum owner-scoped business context; create a plan artifact. Task creation is available only after the owner reviews and approves the exact task batch. No outreach, financial edits, or deletion.
- Quality: distinguish observed data from recommendations; identify missing data; do not invent actual KPI values or claim a plan has been executed.

## Lead Discovery Agent (formerly “Lead Scraper”)

**Purpose:** discover and qualify prospective businesses from explicitly permitted public sources.

- Inputs: approved source list, ICP filters, locations, services, exclusion list, and a date/rate limit.
- Output: candidate business, public evidence/source URLs and dates, qualification explanation, confidence, hiring signals only when public and relevant, and a duplicate-match hint.
- Permissions: public discovery and owner-scoped duplicate reads; create a review artifact or pending candidates. Inserting/importing into the CRM requires the owner to approve the exact candidate set. No messages, outreach, contact harvesting from restricted sources, CAPTCHA/auth bypass, or record deletion.
- Quality: use minimal business contact data; cite source evidence; respect robots rules, terms, rate limits, and applicable privacy law. Do not infer sensitive traits.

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
4. Lead Discovery Agent using an owner-approved source allowlist and reviewed CRM imports.

Ship and evaluate each agent separately; do not enable all agents in one release.
