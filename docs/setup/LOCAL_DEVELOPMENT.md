# Local development

1. Install Node.js 20.9 or newer and npm.
2. Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable key. Sticky notes and the private workflow library use the configured Supabase project. To show live n8n activity, optionally set `N8N_API_BASE_URL` (ending in `/api/v1`) and a server-only read-only `N8N_API_KEY`; both may remain blank.
3. Disable public signups in Supabase Auth and create the single owner account. The profile migration adds its `profiles` row automatically.
4. Apply migrations with the Supabase CLI: `npx supabase db push` after linking the project, or run each migration in the SQL editor.
5. Run `npm install`, `npm run dev`, then open `http://localhost:3000`.
6. Validate changes with `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.

Never place a service-role key in `NEXT_PUBLIC_*` or commit credentials.
