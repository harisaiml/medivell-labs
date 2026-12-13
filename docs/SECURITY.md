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
