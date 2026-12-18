import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { assistantLeadRecordSchema, assistantProjectRecordSchema, buildAssistantContext } from "./lead-context";

const assistantQueries = readFileSync(resolve(process.cwd(), "src/features/assistant/queries.ts"), "utf8");
const assistantPayload = readFileSync(resolve(process.cwd(), "src/features/assistant/server-payload.ts"), "utf8");

const lead = {
  company_name: "Northwind Health", website: "https://northwind.example", industry: "Healthcare", country: "Pakistan",
  lead_source: "Referral", services_required: ["Brand design", "Web design"], status: "qualified" as const,
};
const project = { id: "15ebfda2-69f3-41d2-88de-a66106d24304", status: "active" as const, starts_on: "2026-12-01", due_on: "2027-01-15" };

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
    expect(assistantPayload).toMatch(/select\("company_name, website, industry, country, lead_source, services_required, status"\)/);
    expect(assistantPayload).toMatch(/\.eq\("owner_id", ownerId\)\.is\("deleted_at", null\)\.in\("id", request\.leadIds\)/);
    expect(assistantQueries).toMatch(/select\("id, company_name, industry, status"\)/);
    expect(assistantQueries).toMatch(/\.eq\("owner_id", user\.id\)\.is\("deleted_at", null\)/);
    expect(assistantPayload).toMatch(/select\("id, status, starts_on, due_on"\)/);
    expect(assistantPayload).toMatch(/\.eq\("owner_id", ownerId\)\.in\("id", request\.projectIds\)/);
    expect(assistantPayload).not.toMatch(/from\("contacts"\)|from\("activities"\)|from\("deals"\)|select\("\*"\)/);
    expect(assistantPayload).not.toMatch(/from\("clients"\)|from\("tasks"\)|from\("project_milestones"\)/);
  });

  it("projects selected projects to anonymized status and dates only", () => {
    expect(assistantProjectRecordSchema.safeParse(project).success).toBe(true);
    expect(assistantProjectRecordSchema.safeParse({ ...project, name: "Client Confidential" }).success).toBe(false);
    const context = buildAssistantContext("", [], [project]);
    expect(context).toContain('"project":"Selected project 1"');
    expect(context).toContain('"status":"active"');
    expect(context).toContain('"dueOn":"2027-01-15"');
    expect(context).not.toContain(project.id);
    expect(context).not.toContain("client_id");
    expect(context).not.toContain("Client Confidential");
  });

  it("combines CRM and anonymized project context without exposing project IDs", () => {
    const context = buildAssistantContext("Timeline check", [lead], [project]);
    expect(context).toContain('"company":"Northwind Health"');
    expect(context).toContain('"project":"Selected project 1"');
    expect(context).not.toContain(project.id);
  });
});
