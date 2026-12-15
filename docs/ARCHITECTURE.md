# AgencyOS architecture

- Next.js App Router and strict TypeScript.
- Supabase Auth with cookie-backed server sessions through `@supabase/ssr`.
- Supabase PostgreSQL is the source of truth. Every schema change uses a checked-in SQL migration.
- Server Actions / Route Handlers validate untrusted input with Zod.
- Exposed tables use owner-scoped Row Level Security. Service-role credentials are server-only and reserved for explicit administrative work.
- Supabase Storage holds files; metadata and ownership live in PostgreSQL.
- n8n executes external automations; AgencyOS stores connection metadata and run logs.
- Feature code stays under `src/features`; shared UI and server utilities stay under `src/components` and `src/lib`.

Keep the first release as one Next.js application and one Supabase project. Add infrastructure only for a documented product requirement.

## AI (planned, not implemented)

Future AI features use a centralized, server-only, provider-independent gateway for OpenAI and Gemini. Static code defines agent identities, tool allowlists, and permission scopes; Supabase stores owner-scoped operational state. Provider output is untrusted, parsed with Zod, and tools execute only through narrow application services. Human approval gates sensitive writes. Use n8n for approved long-running external workflows instead of a custom automation engine. See [AI architecture](AI_ARCHITECTURE.md) and the supporting AI design documents. These are target decisions only; no gateway or agent runtime exists yet.
