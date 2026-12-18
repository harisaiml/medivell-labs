import { describe, expect, it } from "vitest";
import { normalizeResearchSources, researchInputText, researchRequestSchema } from "./domain";

const base = { question: "Assess public market size", geography: "Pakistan", industry: "Healthcare", service: "Automation", timeWindow: "2025-2026", allowedDomains: ["who.int"], idempotencyKey: "00000000-0000-4000-8000-000000000001" };

describe("public research request contract", () => {
  it("accepts bounded public scope and normalizes it into provider input only", () => {
    const parsed = researchRequestSchema.parse(base);
    expect(researchInputText(parsed)).toContain('"question":"Assess public market size"');
    expect(researchInputText(parsed)).not.toContain("idempotencyKey");
    expect(researchRequestSchema.safeParse({ ...base, allowedDomains: ["https://who.int/path"] }).success).toBe(false);
    expect(researchRequestSchema.safeParse({ ...base, allowedDomains: ["who.int", "who.int"] }).success).toBe(false);
  });

  it("keeps only unique safe HTTPS citations", () => {
    const normalized = normalizeResearchSources([
      { type: "url_citation", url: "https://example.org/a", title: "Example" },
      { type: "url_citation", url: "https://example.org/a", title: "Duplicate" },
      { type: "url_citation", url: "http://example.org", title: "HTTP" },
      { type: "url_citation", url: "https://user:pass@example.org/", title: "Credential URL" },
      { type: "url_citation", url: "javascript:alert(1)", title: "Unsafe" },
    ], "2026-12-18");
    expect(normalized).toEqual([{ title: "Example", url: "https://example.org/a", retrievedOn: "2026-12-18" }]);
  });
});
