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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
