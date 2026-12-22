# Dashboard Motion and Glass Tiles Plan

## Goal

Add restrained, relevant motion and reflective tile details to open areas of the AgencyOS dashboard without competing with its data or navigation.

## Scope

- Slowly animate the existing concentric hero ring as a quiet background orbit.
- Add one small, CSS-only signal node that drifts/pulses in unused hero space to suggest leads and work moving through the agency.
- Give the two snapshot stickers a subtle hover lift on pointer devices while keeping their resting positions unchanged.
- Add restrained liquid-glass-inspired treatments to the metric tiles: translucent highlight layers, fine reflective edges, and soft light movement. Keep text contrast strong and preserve the current Signal Noir palette.
- Keep decoration non-interactive and hidden from assistive technology; preserve mobile layout and honor `prefers-reduced-motion`.
- Add focused CSS contract tests, run the test suite and production build, and review the visual diff for regressions.

## Out of scope

No new data, content, dependencies, or motion outside the dashboard overview in this phase. Deployment requires separate user approval after validation.

## Current implementation

The dashboard hero already has static concentric rings (`.executive-hero::before`) and two static snapshot stickers. The metric tiles are currently opaque white cards. No ambient dashboard motion exists yet.

## Visual reference

Use Apple’s recent Liquid Glass direction as inspiration for controlled translucency, reflection, and improved contrast, without copying platform UI. Apple describes iOS 27 Liquid Glass as using more uniform refraction and improved contrast: https://apps.apple.com/us/iphone/story/id1835737172

## Approval

Approved by the user (expanded motion and glass tile scope). Implementation and validation complete: 210 tests, lint, typecheck, production build, and diff checks pass. Deployment is pending separate user approval.
