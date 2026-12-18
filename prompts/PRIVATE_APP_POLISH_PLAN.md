# Private AgencyOS App Polish Plan

## Goal

Apply the checklist items that improve a private, authenticated, single-owner workspace. Do not turn AgencyOS into a public marketing site.

## Included

- Add a branded root `not-found.tsx` for unknown routes and invalid records, with a useful way back to sign-in or the workspace.
- Add an app-level `error.tsx` with a safe, accessible retry state. Never display raw server exception text or secrets; expose only a safe error reference when available.
- Add a lightweight root `loading.tsx` for route transitions that do not already have a route-specific loading component. Keep the existing dashboard skeleton.
- Add browser-tab titles for the login/setup page and primary workspace routes using the installed Next.js metadata conventions. Keep SEO-oriented copy minimal because the workspace is private and should not be indexed.
- Add a small Medivell Labs / AgencyOS SVG app icon using the existing brand mark.
- Add `robots.ts` to disallow all crawlers. Do not add a sitemap for authenticated business records.
- Update app documentation and add focused tests for the metadata, robots, and route UI conventions.

## Intentionally excluded

- Public CTA, sticky marketing CTA, thank-you page, public privacy/terms pages, public contact address, cookie banner, and visitor analytics. These belong to a public marketing or lead-capture site, which this private workspace is not.
- Open Graph marketing art and sitemap entries for owner-only pages.
- Do not rely on `robots.txt` for access control; Supabase/Next authentication remains the security boundary.

## Validation

- Follow the installed Next.js documentation for metadata, icons, `not-found.tsx`, `loading.tsx`, and `error.tsx`.
- Add focused tests, run the test suite, lint, typecheck, and production build; review the diff for accessibility, privacy, and security.
- No Supabase schema change is expected in this UI polish phase.
