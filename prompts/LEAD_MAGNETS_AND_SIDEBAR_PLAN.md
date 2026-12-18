# Lead Magnets and Sidebar Scrolling Plan

## Scope

Implement two focused workspace improvements for the single owner:

1. Make the desktop and tablet sidebar navigation scroll vertically when its links exceed the available viewport height. Keep the Medivell Labs brand and private-workspace note fixed in place. Keep the existing small-screen horizontal navigation behavior.
2. Add a **Lead Magnets** workspace module where the owner can upload, list, download, and remove private lead-magnet documents, including PDFs, office documents, spreadsheets, presentations, text/markdown, CSV, JSON/YAML, and common image formats. Files are private reference assets; they are not parsed, executed, published, or exposed through client logins.
3. Investigate and fix the reported generic Next.js server-error page that appears after saving or changing data and reloading. Trace the affected mutation/revalidation and server-render paths, use available local or hosting logs to identify the root cause, fix that cause, and add a regression check. If hosting logs or a reproducible request are needed but unavailable, report the exact missing evidence rather than guessing at a fix.

## Implementation outline

- Add a Lead Magnets route and navigation entry, using the existing feature-based route and module conventions.
- Add an owner-scoped `lead_magnets` metadata table and a private Supabase Storage bucket through a checked-in migration. Apply RLS and storage object policies that constrain every operation to the authenticated owner’s folder. Use a dedicated bucket so the AI Workflows library’s formats, policies, and semantics remain unchanged.
- Add server actions that authenticate the owner, validate title/description, file size, filename, MIME type, and allowed extension with Zod/server checks, and safely coordinate storage and metadata operations. Downloads use short-lived signed URLs. Deletion removes the object before removing its metadata; failed storage operations preserve metadata.
- Build an accessible upload form and responsive library list with clear empty, success, and error states. Enforce a documented upload-size limit and reject unsupported or mismatched file types.
- Update workspace and security/database documentation.
- Add focused migration, validation, RLS-policy, and UI/action tests; run relevant tests, lint, typecheck, and production build. Review the final diff for security and responsive regressions.
- After local validation, apply the pending checked-in migration to the configured Supabase project and verify its migration ledger, following the repository instructions. Report any blocker without claiming remote application succeeded.

## Sidebar behavior

- Make the navigation region the flexible, vertically scrollable area inside the fixed-height sidebar (`min-height: 0`, `overflow-y: auto`).
- Preserve keyboard access and visible focus; allow normal wheel, touch, and scrollbar scrolling. Keep the existing mobile horizontal overflow behavior.

## Reload error investigation

- Inspect all server actions and their cache revalidation paths, plus the relevant App Router server-render/data-query paths.
- Reproduce a representative save/update followed by a reload where possible. Inspect the local server output or deployment function logs for the failing request without exposing credentials or customer data.
- Correct the underlying exception/configuration issue and add focused coverage for the affected mutation and reload behavior. Keep errors sanitized for users while retaining safe server-side diagnostics.

## Out of scope

- Public landing pages, lead capture forms, campaign delivery, email automation, analytics, document preview/parsing, AI processing, client access, and workflow execution.
- No credentials or file contents in logs, source control, or client-visible metadata beyond the owner’s authenticated workspace.
