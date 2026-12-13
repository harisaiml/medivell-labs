# AgencyOS

AgencyOS is the private, single-owner workspace for Medivell Labs sales, clients, delivery, finance, and operations.

## Start

1. Follow [local setup](docs/setup/LOCAL_DEVELOPMENT.md).
2. Copy `.env.example` to `.env.local` and add the Supabase project URL and publishable key.
3. Disable public signups and provision the owner account in Supabase Auth.
4. Link Supabase and apply `supabase/migrations`.
5. Run `npm run dev`.

For client conversion and onboarding, apply `20261213020000_client_onboarding.sql` after the CRM migration; see [client setup](docs/setup/CLIENTS.md).

For project delivery, apply `20261214000000_project_delivery.sql` after CRM and client onboarding; see [project setup](docs/setup/PROJECTS.md).

## Checks

Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.

Read [architecture](docs/ARCHITECTURE.md), [product scope](docs/PRODUCT_SPEC.md), [database design](docs/DATABASE_DESIGN.md), and [security rules](docs/SECURITY.md) before feature work.
