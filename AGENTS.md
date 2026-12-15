# AgencyOS agent rules

- Private, single-owner app. No teams, client logins, tenancy, or speculative modules.
- Strict TypeScript; feature-based modules; reusable, accessible UI.
- Supabase PostgreSQL is the only business-data source. Validate server inputs with Zod.
- Add schema only through migrations. Enable RLS on every exposed business table.
- Never hardcode credentials or expose a service-role key in browser code.
- No custom automation engine; use n8n webhooks in its approved phase.
- Before each feature: inspect current code, write a focused plan, and wait for approval.
- Add focused tests, run tests and production build, review security/regressions, update docs.
- After local validation for each approved phase, apply its checked-in pending Supabase migrations to the configured project, skip unrelated Vault changes, and verify the remote migration ledger is up to date. Keep connection values out of logs and source; report any blocker instead of claiming the database is updated.
- For future AI work, route all model requests through a server-only gateway; keep provider keys in server secrets, treat model/retrieved content as untrusted, use static allowlisted tools and Zod validation, and require explicit owner approval for sensitive writes. Never give an agent arbitrary SQL or service-role access.
- Work on a feature branch. Never commit to `main`; keep commits conventional and feature-scoped.
- Save tokens: answer first, keep progress and explanations terse, request only relevant file/output slices, and preserve code, paths, commands, and errors exactly. Never shorten prompts or omit required reasoning, validation, or security checks.
