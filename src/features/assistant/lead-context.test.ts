import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { assistantLeadRecordSchema, buildAssistantContext } from "./lead-context";

const assistantAction = readFileSync(resolve(process.cwd(), "src/features/assistant/actions.ts"), "utf8");
const assistantQueries = readFileSync(resolve(process.cwd(), "src/features/assistant/queries.ts"), "utf8");

const lead = {
  company_name: "Northwind Health", website: "https://northwind.example", industry: "Healthcare", country: "Pakistan",
  lead_source: "Referral", services_required: ["Brand design", "Web design"], status: "qualified" as const,
};

describe("assistant CRM context projection", () => {
  it("accepts only the approved CRM fields and serializes a minimized projection", () => {
    expect(assistantLeadRecordSchema.safeParse(lead).success).toBe(true);
    expect(assistantLeadRecordSchema.safeParse({ ...lead, email: "contact@example.com" }).success).toBe(false);
    const context = buildAssistantContext("Need a short market overview", [lead]);
    expect(context).toContain('"company":"Northwind Health"');
    expect(context).not.toContain("email");
    expect(context).not.toContain("notes");
    expect(context).not.toContain("contact@example.com");
  });

  it("bounds selected lead values and refuses combined context beyond 8,000 characters", () => {
    const longLead = { ...lead, company_name: "C".repeat(400) };
    const context = buildAssistantContext("", [longLead]);
    expect(context).not.toBeNull();
    expect(JSON.parse(context!).selectedCrmLeads[0].company).toHaveLength(160);
    expect(buildAssistantContext("x".repeat(8000), [lead])).toBeNull();
  });

  it("re-fetches only the approved lead columns under the authenticated owner", () => {
    expect(assistantAction).toMatch(/select\("company_name, website, industry, country, lead_source, services_required, status"\)/);
    expect(assistantAction).toMatch(/\.eq\("owner_id", user\.id\)\.is\("deleted_at", null\)\.in\("id", parsed\.data\.leadIds\)/);
    expect(assistantQueries).toMatch(/select\("id, company_name, industry, status"\)/);
    expect(assistantQueries).toMatch(/\.eq\("owner_id", user\.id\)\.is\("deleted_at", null\)/);
    expect(assistantAction).not.toMatch(/from\("contacts"\)|from\("activities"\)|from\("deals"\)|select\("\*"\)/);
  });
});
