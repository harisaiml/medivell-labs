# Button hover motion plan

## Goal

Make button feedback feel intentional and responsive within the Signal Noir interface.

## Scope

- Add a consistent short transition and restrained hover lift to enabled primary and secondary buttons across the workspace.
- Deepen primary red to Vampire Blood on hover; use a subtle Periwinkle border/surface cue for secondary controls.
- Add a brief pressed state, keep disabled controls stationary, and avoid sticky hover effects on touch devices.
- Keep keyboard focus visible and honor the existing `prefers-reduced-motion` rule.
- Add a focused CSS contract check and run tests, lint, typecheck, and production build.

## Out of scope

No layout, business behavior, dependencies, database changes, or animated navigation/cards outside button controls.

## Status

Approved and implemented on `codex/button-hover-motion`. Tests, lint, typecheck, production build, and diff checks pass.
