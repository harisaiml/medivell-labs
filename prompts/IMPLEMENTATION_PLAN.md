# AgencyOS — Phase 1 implementation plan

## Scope

Establish the private, single-owner application foundation. Do not implement CRM or other business modules in this phase.

## Proposed changes

1. Replace the standalone HTML prototype with a strict TypeScript Next.js application.
2. Create a modular app shell, responsive navigation, accessible shared UI primitives, and empty route shells for the agreed modules.
3. Add Supabase browser and server clients, environment variable validation, and private owner authentication. Never expose the service-role key.
4. Add the first SQL migration for `profiles` and the initial owner-scoped foundation. Enable RLS and deny access without an authenticated owner policy.
5. Add project guidance and setup documentation: `AGENTS.md`, product/architecture/database/design/security notes, environment example without secrets, and local setup steps.
6. Add focused validation and tests for environment configuration, protected routes, and database access policy. Add production build and test scripts.

## Data and security decisions

- Supabase PostgreSQL is the source of truth; no browser localStorage business records.
- Use UUID identifiers and UTC timestamps.
- Authenticated user owns their profile and business records. Initial scope has no organizations, members, client logins, or multi-tenancy.
- Keep keys in environment variables. Browser receives only the publishable/anon key; service role stays server-only and is not needed for normal user flows.
- Use a migration for every schema change. Do not add n8n execution infrastructure in this phase.

## Acceptance criteria

- App runs locally from documented setup instructions and renders a responsive authenticated app shell.
- Signed-out requests cannot access the private workspace; sign-in/out flows work with Supabase Auth.
- Database migration applies cleanly; RLS blocks unauthenticated access and permits only the authenticated owner's records.
- Strict TypeScript, focused tests, and production build pass.
- No credentials, unrelated modules, or speculative integrations are added.

## Git workflow

- Start only after plan approval and after confirming the target repository.
- Use a feature branch; never commit to `main`.
- Keep the foundation as one conventional commit after review and passing checks.

## Approval gate

Plan approved. Implementation is on local branch `feature/phase1-foundation`. No remote is configured: the connected GitHub account returned no accessible repositories, and no repository target has been provided.

Phase 1 is implemented locally. Tests, lint, typecheck, and production build results are recorded in the completion summary; live Supabase sign-in requires owner-provided project credentials and applying the migration.
