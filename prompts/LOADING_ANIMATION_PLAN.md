# Loading Animation Plan

## Goal

Make navigation and workspace loading feel deliberate and polished across AgencyOS instead of showing only a line of text or plain skeleton blocks.

## Scope

- Add a branded, full-page loading treatment for route transitions using the existing Signal Noir palette and Medivell Labs identity.
- Use a smooth, looping red infinity mark inspired by the supplied GIF as the centerpiece, with a clear status message for screen readers.
- Upgrade the dashboard loading skeleton so it feels cohesive with the new treatment and has subtle motion rather than generic shimmer alone.
- Keep layout stable, avoid delaying navigation, support mobile layouts, and honor `prefers-reduced-motion` with a static equivalent.
- Recreate the mark as an inline accessible SVG/CSS animation rather than relying on the downloaded GIF, so it scales crisply and can inherit the app's red accent.
- Add focused loading UI checks; run tests, lint, typecheck, and production build; review accessibility and regressions.

## Out of scope

No artificial loading delays, route or data behavior changes, dependencies, database changes, or deployment in this phase. Deployment will be requested separately after implementation and validation.

## Current implementation

- `src/app/loading.tsx` displays a centered text-only loading state.
- `src/app/dashboard/loading.tsx` displays text with static skeleton areas; the dashboard skeleton has a generic shimmer animation.
- `src/app/design-system.css` and `src/app/globals.css` contain the related loading styles.

## Approval

Approved by the user. Implementation is complete; tests, lint, typecheck, production build, and diff checks pass. Deployment is pending separate user approval.
