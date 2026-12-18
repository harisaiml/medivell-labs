import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "src/features/business-analytics/queries.ts"), "utf8");

describe("business analytics query security", () => {
  it("runs only on the server and redirects without an authenticated owner", () => {
    expect(source).toMatch(/^import "server-only";/);
    expect(source).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(source).toMatch(/if \(authError \|\| !user\) redirect\("\/login"\)/);
  });

  it.each(["deals", "payments", "expenses", "invoices"])("filters %s queries to the authenticated owner", (table) => {
    expect(source).toMatch(new RegExp(`from\\("${table}"\\)[\\s\\S]{0,260}?eq\\("owner_id", user\\.id\\)`));
  });

  it("loads the timezone only from the authenticated owner's profile", () => {
    expect(source).toMatch(/from\("profiles"\)\.select\("timezone"\)\.eq\("id", user\.id\)/);
    expect(source).not.toMatch(/service_role|SUPABASE_SERVICE_ROLE_KEY/i);
  });
});
