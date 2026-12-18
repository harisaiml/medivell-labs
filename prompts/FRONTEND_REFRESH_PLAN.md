# Medivell Labs frontend refresh plan

## Goal

Make the private workspace feel like a finished, recognizable Medivell Labs product instead of a generic starter dashboard.

## Direction

- Use the supplied Signal Noir system with its stated balance: 60% Bright Snow (`#FAFBFD`), 25% Matte Black (`#0A0A0A`), 10% Electric Red (`#AA0003`), 4% Periwinkle (`#BFB4DC`), and 1% Vampire Blood (`#810000`).
- Reserve the single charcoal-to-Vampire Blood gradient for the hero or one CTA surface; keep other sections flat.
- Use Space Grotesk for headings, Inter for body and buttons, and JetBrains Mono for compact technical labels.
- Take only the Oslo reference's vibe: bold editorial hierarchy, a confident brand lockup, generous rounded content groupings, and a few playful floating callouts adapted to real dashboard metrics.
- Do not reuse Oslo's colors, copy, logo, illustrations, or asset styling. Keep the Signal Noir palette and Medivell Labs identity.
- Keep the UI spacious, with purposeful card grouping and generous body text; avoid turning the dashboard into a marketing landing page.
- Retain the current private, single-owner product and the existing server-side data behavior.

## Scope

- Refresh the shared authenticated shell: brand block, navigation hierarchy, current-page indication, account area, spacing, and responsive behavior.
- Redesign the owner overview: welcome area, five existing metrics, attention state, task lists, and follow-ups using only existing dashboard data.
- Restyle the sign-in screen so the first page matches the workspace brand and clearly communicates private owner access.
- Centralize the updated visual tokens and reusable shell/dashboard styles without adding a UI dependency.
- Add focused checks for navigation/current-route accessibility and preserve existing data/action behavior; update the frontend documentation.

## Out of scope

No schema, Supabase, business logic, new modules, charting dependency, client access, deployment, or credential changes.

## Validation

Run focused tests, full test suite, lint, typecheck, production build, and `git diff --check`; review keyboard focus and narrow-screen layouts.

## Status

Approved and implemented on `codex/signal-noir-frontend-refresh`. Tests, lint, typecheck, production build, and diff checks pass. No database changes are included.
