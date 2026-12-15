import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "src/features/dashboard");
const query = readFileSync(resolve(root, "queries.ts"), "utf8");
const component = readFileSync(resolve(root, "components/executive-dashboard.tsx"), "utf8");

describe("executive dashboard security", () => {
  it("authenticates before calling the no-argument owner-scoped summary", () => {
    expect(query).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(query).toMatch(/supabase\.rpc\("get_executive_dashboard"\)/);
    expect(query).not.toMatch(/service_role|serviceRole|owner_id\s*:/i);
  });

  it("shows no lead notes, client contact details, or invoice notes", () => {
    expect(component).not.toMatch(/contactEmail|contactPhone|primary_contact|invoice_number|\.notes\b/i);
  });
});
