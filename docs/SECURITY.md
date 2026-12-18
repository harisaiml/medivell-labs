# Security rules

- Authentication required for all workspace routes and business data.
- Use Supabase SSR cookie sessions and verify the user on the server.
- Enable RLS on every exposed table; policies must bind rows to `auth.uid()`.
- Browser may use only the project URL and publishable key. Never send the service-role key to a client.
- Validate all submitted values on the server. Treat browser state as untrusted.
- Keep `.env*` out of Git except the placeholder `.env.example`.
- Store timestamps in UTC; format them using the owner timezone.
- CRM writes verify the authenticated user, validate fields with Zod, set `owner_id` server-side, and rely on RLS plus composite lead-owner foreign keys.
- CRM CSV export requires an authenticated session, applies the same owner filters, is private/no-store, and neutralizes spreadsheet formulas.
- Client conversion verifies the owner session, validates the won deal on the server, and revalidates conversion inside the database trigger. Client and checklist rows use owner-scoped RLS and composite foreign keys.
- The onboarding seeding trigger is a fixed-path security-definer function. It verifies `auth.uid()` matches the client owner, runs only from the client insert trigger, and has no direct execute grant.
- Finance records use owner-scoped RLS and composite foreign keys for invoice/client/item/payment ownership. Invoice creation, sending, and manual payment recording use fixed-search-path security-definer RPCs with explicit `auth.uid()` ownership checks, revoked public/anonymous execution, and transaction-level balance validation. Direct item/payment table writes are not granted.
- Lead Magnets metadata and private Storage objects are owner-scoped with RLS/path policies. Upload actions validate metadata, file size, an extension/MIME allowlist, and server-derived storage paths; uploads never overwrite. Download routes authenticate and authorize the owner before creating a 60-second signed attachment URL. Files are not interpreted or rendered by the app.
- Finance detail queries paginate every line item and payment for the displayed invoices while filtering by both the session owner and those invoice IDs. If pagination or any required finance query fails, balances and finance details are hidden rather than calculated from a partial result. Monetary aggregation uses integer minor units.
