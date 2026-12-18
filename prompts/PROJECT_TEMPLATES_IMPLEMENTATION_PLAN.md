# Project Templates Implementation Plan

## Goal

Add reusable project starters to the existing project creation flow, so common agency engagements begin with a useful milestone and task checklist.

## Repository findings

- Project delivery already supports owner-scoped projects, milestones, and tasks, but project creation always starts blank.
- The product spec includes project templates. There is no template schema or project creation transaction today.
- Existing project, milestone, and task tables have owner-scoped RLS and composite ownership foreign keys.

## Proposed scope

1. Add a template selector and a clear preview to the project creation form. Keep **Blank project** as the default.
2. Add three built-in, code-defined starters:
   - **Website & landing page** — discovery, design, build, QA and launch milestones.
   - **Brand identity** — discovery, direction, identity design, and handoff milestones.
   - **AI workflow delivery** — requirements, build, testing, and handoff milestones.
3. Create the project, milestones, and tasks in one database transaction. Use a narrowly scoped `SECURITY INVOKER` RPC that requires `auth.uid()`, checks that the selected client belongs to the caller, validates payload bounds, and remains subject to the existing RLS policies.
4. Keep all task statuses at To do, create no dates or assignments, and allow the owner to edit milestones and tasks through the existing project detail page.
5. Validate project inputs and template payloads on the server with Zod. Treat the template catalog as trusted static application data; the client submits only a template key, never arbitrary checklist JSON.

## Data and migration

Add one migration for the owner-checked project creation RPC. Do not add template tables or store template data per client. After local validation, apply the checked-in migration to the configured Supabase project and verify the migration ledger and function grants/search path. No business rows should be read or modified during migration verification.

## Validation

- Test template keys, checklist contents/count bounds, form validation, and blank-project behavior.
- Add migration security tests for fixed `search_path`, `auth.uid()` ownership checks, RLS-compatible invoker mode, and authenticated-only execution.
- Run the full tests, lint, strict typecheck, production build, and `git diff --check`.
- Review that failure rolls back the whole project creation and leaves no partial project, milestones, or tasks.
- Update project setup/product docs and commit the feature separately on a feature branch.

## Out of scope

Owner-created or editable templates, template libraries, task date offsets, task assignment, project duplication, client logins, and automation triggers.

## Approval and completion

- Approved by the owner before implementation.
- Implemented on `codex/project-templates` with migration `20261218122755_project_templates.sql` applied and verified in Supabase.
- Validation: all tests, lint, typecheck, and production build passed.
