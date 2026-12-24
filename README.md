<div align="center">
  <img src="assets/agencyos-cover.svg" alt="AgencyOS by Medivell Labs — a considered workspace for the work behind an agency" width="100%" />
</div>

<div align="center">

**The operating system for the work behind an agency.**

One focused workspace for Medivell Labs to manage the path from first lead to finished delivery.

[Product scope](docs/PRODUCT_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Local setup](docs/setup/LOCAL_DEVELOPMENT.md) · [Security](docs/SECURITY.md)

</div>

---

## What is AgencyOS?

AgencyOS is the private, single-owner operating workspace built for **Medivell Labs**. It brings sales, client onboarding, project delivery, finance, workflow references, and business reporting into one Next.js application backed by Supabase.

It is intentionally an internal tool for one agency owner. The initial release has no team accounts, client logins, multi-tenancy, payment processing, or custom automation engine.

## Workspace

| Area | What it does |
| --- | --- |
| **Executive dashboard** | A quick view of current work, follow-ups, and business activity. |
| **CRM and sales** | Keep leads and opportunities organized through the sales pipeline. |
| **VSL / Sales Ops** | Store private contracts and sales documents alongside Loom, Drive and other web links. Search and filter entries using renameable labels. |
| **Client onboarding** | Convert a won opportunity into an owner-managed client record and track the onboarding checklist. |
| **Project delivery** | Organize client projects with milestones, tasks, priorities, and due dates. |
| **Finance** | Create invoices, record manual payments, track expenses, and view balances by currency. AgencyOS does not process payments. |
| **AI Workflows** | Keep sticky-note ideas and private JSON, YAML, Markdown, or text workflow exports. A configured n8n connection can show read-only activity. Stored files are not imported or executed. |
| **AI infrastructure** | Configure provider/model settings and budgets, and review bounded AI usage records. Provider requests and agent execution are not active. |
| **Analytics and settings** | Review owner-only business reporting and workspace configuration. |

See the [product scope](docs/PRODUCT_SPEC.md) for the shipped boundaries and detailed module documentation in [`docs/setup`](docs/setup/).

## Product principles

- **One owner, one source of truth.** Supabase PostgreSQL stores business records; there are no browser-only business records.
- **Private by default.** Authenticated server routes and owner-scoped row-level security protect workspace data.
- **Small, clear modules.** Feature code is organized by domain in `src/features`.
- **Automations stay explicit.** n8n is an optional external runner. AgencyOS does not implement a second workflow engine.
- **AI is infrastructure today.** Gateway, configuration, and usage reporting are present; agent execution and live provider calls remain separate future work requiring approval.
- **Money stays in its currency.** PKR, USD, GBP, AUD, and CAD totals are not combined without an explicit exchange rate.

## Built with

- [Next.js](https://nextjs.org/) App Router and React
- TypeScript in strict mode
- [Supabase](https://supabase.com/) Auth, PostgreSQL, Row Level Security, and private Storage
- Zod for server-side input validation
- n8n as an optional external workflow service
- Vitest and ESLint

## Architecture at a glance

```text
Browser
  └─ Next.js App Router
       ├─ Feature modules and accessible UI
       ├─ Server Actions / Route Handlers — Zod validation + owner session
       ├─ Server-only AI gateway and optional read-only n8n client
       └─ Supabase SSR client
            ├─ PostgreSQL — business records, protected by RLS
            ├─ Auth — single owner account
            └─ Private Storage — workflow export files
```

Every schema change belongs in a checked-in migration under [`supabase/migrations`](supabase/migrations/). Never expose a service-role key to browser code. More detail is in the [architecture](docs/ARCHITECTURE.md), [database design](docs/DATABASE_DESIGN.md), and [AI architecture](docs/AI_ARCHITECTURE.md) documents.

## Get started

### Requirements

- Node.js **22 or newer**
- npm
- A Supabase project
- Supabase CLI access to apply database migrations

### Local setup

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/harisaiml/medivell-labs.git
   cd medivell-labs
   npm ci
   ```

2. Create `.env.local` from the example and add the Supabase project URL and publishable key:

   ```bash
   cp .env.example .env.local
   ```

   Required values:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   Optional server-only integrations:

   ```dotenv
   # Optional read-only n8n activity panel; URL should end with /api/v1
   N8N_API_BASE_URL=
   N8N_API_KEY=

   # Reserved for server-side AI provider calls; no agents are enabled
   OPENAI_API_KEY=
   GEMINI_API_KEY=
   ```

   Never use a service-role key as a `NEXT_PUBLIC_*` variable or commit real credentials.

3. Disable public signups in Supabase Auth and provision the single owner account.

4. Authenticate and link the Supabase CLI to your project, then apply the checked-in migrations:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   For schema and feature setup notes, see [local development](docs/setup/LOCAL_DEVELOPMENT.md), [CRM](docs/setup/CRM.md), [clients and onboarding](docs/setup/CLIENTS.md), [projects](docs/setup/PROJECTS.md), and [finance](docs/setup/FINANCE.md).

5. Start the app:

   ```bash
   npm run dev
   ```

   Visit [http://localhost:3000](http://localhost:3000).

## Quality checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Repository map

```text
src/
  app/                 App Router pages, route handlers, and global styles
  components/          Shared workspace UI
  features/            CRM, onboarding, projects, finance, analytics, AI Workflows
  lib/                 Supabase clients, AI gateway, shared server utilities
supabase/
  migrations/          Ordered PostgreSQL schema and policy changes
docs/                  Product, architecture, security, and setup guides
prompts/               Reviewed implementation plans
assets/                Repository presentation assets
```

## Security and privacy

- All business tables exposed through Supabase have row-level security and owner-scoped policies.
- Server Actions and route handlers validate untrusted input on the server.
- The browser only receives the Supabase project URL and publishable key.
- Provider credentials and n8n API keys stay in server-side environment variables.
- Workflow exports live in a private Storage bucket and are served only after owner authorization.
- Uploaded workflow files are references for the owner; the app never interprets them as executable workflows.
- AI provider content is not requested automatically, and no agent has business-data write access.

Read the full [security rules](docs/SECURITY.md) and [AI security model](docs/AI_SECURITY.md) before changing data flows.

## Project status

AgencyOS is actively developed for Medivell Labs. CRM, onboarding, project delivery, finance, owner dashboards, AI infrastructure foundations, and the AI Workflows hub are implemented. The feature set remains intentionally owner-only. Client access, team permissions, payment processing, and agent execution are outside the shipped scope.

## License

No open-source license has been added. All rights reserved unless the repository owner adds a license.
