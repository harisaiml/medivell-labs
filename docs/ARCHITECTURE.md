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
