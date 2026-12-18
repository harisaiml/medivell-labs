# Workspace Profile Settings Plan

**Status:** Approved and implemented on `codex/workspace-profile-settings`.

## Goal

Let the single workspace owner update the profile preferences already stored in Supabase and used by AgencyOS.

## Repository findings

- `/settings` currently exposes AI provider/model and budget configuration only.
- `profiles` already stores `full_name`, `currency_code`, and `timezone`, with owner-only RLS and authenticated update permission.
- Finance uses the profile currency as its default. The executive and business analytics dashboards use the profile timezone.
- The agency identity is already branded as Medivell Labs; no editable company profile fields or services catalog exist in the current schema.

## Proposed scope

1. Add an owner-only **Workspace profile** section above the existing AI settings on `/settings`.
2. Allow editing the owner display name, default finance currency (PKR, USD, GBP, AUD, CAD), and IANA timezone. Show the signed-in email as read-only context.
3. Validate all form data server-side with Zod, including timezone validity. The action derives the profile ID from the authenticated session and updates only that profile row.
4. Revalidate `/settings`, `/finance`, `/dashboard`, and `/business-analytics` after a successful update so defaults and date boundaries refresh.
5. Keep AI provider/model settings unchanged. Do not add organization name, services, integrations, team access, or any new editable business data.

## Data and migration decision

Use the existing `profiles` row and owner update policy. No schema change or migration is expected. Do not change auth metadata or read secrets.

## Validation

- Add focused tests for valid profile values, trimmed/blank display names, unsupported currencies, invalid timezones, and the existing profile owner policy.
- Review the server action to confirm it ignores client-supplied owner IDs and updates only `user.id`.
- Run tests, lint, strict typecheck, production build, and `git diff --check`.
- No Supabase migration is expected; do not modify the remote schema. If implementation needs additional columns or policy changes, stop and submit a revised plan for approval.
- Update settings documentation and commit this feature separately on a feature branch.

## Out of scope

Editable agency/company identity, services, integration credentials, multiple users, client access, and changes to AI provider settings.

## Approval gate

No implementation begins until the owner explicitly approves this plan.
