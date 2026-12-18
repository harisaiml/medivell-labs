# AgencyOS architecture

- Next.js App Router and strict TypeScript.
- Supabase Auth with cookie-backed server sessions through `@supabase/ssr`.
- Supabase PostgreSQL is the source of truth. Every schema change uses a checked-in SQL migration.
- Server Actions / Route Handlers validate untrusted input with Zod.
- Files marked `"use server"` export async functions only at runtime; shared action state and other values live in ordinary modules.
- Exposed tables use owner-scoped Row Level Security. Service-role credentials are server-only and reserved for explicit administrative work.
- Supabase Storage holds files; metadata and ownership live in PostgreSQL.
- AI Workflows stores owner notes and private workflow files in Supabase; an optional read-only n8n panel reports workflow activity.
- Feature code stays under `src/features`; shared UI and server utilities stay under `src/components` and `src/lib`.

`/lead-magnets` stores owner-only campaign documents in a private Supabase Storage bucket with metadata in PostgreSQL. Uploads use a bounded extension/MIME allowlist and 20 MB limit; downloads are short-lived and force attachments.

Keep the first release as one Next.js application and one Supabase project. Add infrastructure only for a documented product requirement.

Workspace pages set concise browser titles for navigation. The app metadata and `robots.txt` discourage search indexing; `robots.txt` is not an access-control layer. Unknown routes and unexpected render failures use branded recovery screens, and a lightweight root loading state covers routes without a specialized fallback. The dashboard keeps its own detailed loading skeleton.

`/settings` lets the authenticated owner update the existing `profiles` display name, default currency, and timezone row. The settings action derives the row ID from the session and uses the profile table's owner update policy; no new schema or auth metadata writes are needed.

## Executive dashboard

`/dashboard` loads a read-only PostgreSQL summary for the authenticated owner. The function uses the profile timezone for daily/monthly boundaries, groups monetary values by currency, and returns only bounded task and follow-up lists. It runs as the caller and remains subject to existing RLS.

`/business-analytics` reports owner-scoped payment and expense totals for 12 calendar months and a current deal-stage snapshot. `/analytics` remains dedicated to AI usage and safety reporting. Business totals stay grouped by currency and use the existing RLS-protected tables without schema changes.

## AI infrastructure

The server-only OpenAI/Gemini gateway foundation, provider settings, run accounting, and AI usage reporting are implemented. AI Workflows includes owner-scoped sticky notes and a private reference library for automation exports; it does not execute or import uploaded files. Its n8n activity view is optional and read-only. No agent execution or live provider requests have been made. Future agent work requires an explicit phase approval; provider output remains untrusted, parsed with Zod, and sensitive writes require owner approval. Use n8n for approved long-running external workflows instead of a custom automation engine. See [AI architecture](AI_ARCHITECTURE.md) and the supporting AI design documents.
