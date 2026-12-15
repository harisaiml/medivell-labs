# AgencyOS — AI Workflows hub expansion plan

## Goal

Make AI Workflows a useful owner workspace for workflow ideas and saved automation exports. The n8n connection is one optional panel, not a prerequisite for the workspace.

## Proposed page

1. **Sticky notes:** owner can create, edit, and delete idea cards with a short title, body, and selectable color. Persist notes in Supabase; newest edits appear first. No realtime collaboration or client access.
2. **Workflow library:** owner can upload, browse, download, and delete workflow files. Each entry has a display name, automation platform (`n8n`, `Make`, `Zapier`, or `Other`), description, original filename, format, size, and creation time. Support text-based workflow exports (`.json`, `.yaml`, `.yml`, `.md`, `.txt`) with a 2 MB cap. Validate JSON files as JSON; store other formats as private bytes without interpreting or executing them.
3. **Optional n8n activity:** retain the existing read-only workflow/execution panel when server-side n8n settings are configured. Notes and library work when n8n is not configured.

## Supabase design

- Add `workflow_notes` and `workflow_assets` metadata tables, both with `owner_id`, foreign keys to `profiles(id)`, RLS, owner policies, and explicit authenticated grants.
- Add a private `agency-workflow-library` Storage bucket with the same 2 MB file limit and an allowlist for the supported text MIME types. Store objects under `<owner UUID>/<asset UUID>/<safe filename>`.
- Add `storage.objects` policies for authenticated owner-scoped select/insert/delete. Do not enable overwrite/upsert or public access. Use the user's session and RLS; never use a service-role key.
- Keep file metadata and notes in PostgreSQL. Object bytes stay in private Supabase Storage. Serve downloads only through an owner-authenticated request and short-lived signed URL.
- The connected Supabase project currently has the AgencyOS business migrations but no workflow note/library schema. New `public` tables must explicitly receive the needed grants as well as RLS; the Data API no longer exposes new tables automatically.
- Add one checked-in migration and apply it to the configured Supabase project after tests. Verify table RLS, policies, bucket privacy, storage policies, and migration ledger. No user data will be seeded by the migration.

## Validation and security

- Validate every action with Zod and derive `owner_id` from the authenticated Supabase session.
- Enforce title/body/description limits, platform/format allowlists, MIME checks, file size, safe filename generation, and JSON syntax checks on the server.
- Never render uploaded HTML or execute/import workflow files. Preview text only after safe decoding; provide downloads with a forced attachment disposition.
- Handle partial storage/metadata failures and cleanup safely; confirm before destructive deletion.
- Add focused domain, action authorization, migration/RLS, and storage policy tests. Run tests, typecheck, lint, build, and a security/regression review. Update database, architecture, and local setup docs.

## Provided template directory

The supplied `awesome-n8n-templates` collection remains a source for manual owner uploads; do not bulk-copy its 405 templates into the workspace. If selected templates are adapted or committed into the repository later, review embedded credentials and external services and preserve its CC BY 4.0 attribution.

## Implementation status

Implemented on `codex/ai-workflows-hub`. Migration `20261215105555_workflow_notes_and_assets.sql` was applied to Supabase project `ftfzvnfhnyjehaasyntl` and verified: both tables have RLS and owner policies, the private bucket and owner-scoped Storage policies exist, and the remote migration ledger matches the checked-in version. Validation passed: 102 tests, lint, typecheck, and production build. The feature is ready for review and commit.
