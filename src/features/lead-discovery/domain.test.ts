import { describe, expect, it } from "vitest";
import { leadDiscoveryRequestSchema, leadDiscoveryOutputSchema, matchLeadDiscoveryDuplicates, normalizeBusinessDomain, serializeApprovedLeadDiscoveryBatch } from "./domain";

const candidate = {
  companyName: "Northstar Health",
  website: "https://www.northstar.example/",
  industry: "healthcare",
  country: "Pakistan",
  location: "Lahore",
  servicesRequired: ["marketing automation"],
  qualification: "Public site describes a regional healthcare network that may need workflow improvements.",
  evidenceSummary: "Official services page describes healthcare network operations.",
  evidenceUrl: "https://northstar.example/services",
  confidence: "medium" as const,
};

describe("Lead Discovery schemas", () => {
  it("accepts bounded public business criteria and rejects unbounded source lists", () => {
    const request = { industry: "Healthcare", geography: "Pakistan", services: ["automation"], allowedDomains: ["who.int"], excludedCompanies: [], idempotencyKey: "9e8246ae-a636-40ed-8e84-e25239c7a8f5", providerNotice: "true" };
    expect(leadDiscoveryRequestSchema.safeParse(request).success).toBe(true);
    expect(leadDiscoveryRequestSchema.safeParse({ ...request, allowedDomains: Array(11).fill("who.int") }).success).toBe(false);
  });

  it("rejects non-HTTPS and credential-bearing evidence", () => {
    expect(leadDiscoveryOutputSchema.safeParse({ candidates: [{ ...candidate, evidenceUrl: "http://northstar.example" }] }).success).toBe(false);
    expect(leadDiscoveryOutputSchema.safeParse({ candidates: [{ ...candidate, evidenceUrl: "https://person:secret@northstar.example" }] }).success).toBe(false);
  });

  it("normalizes public HTTPS business hosts and marks exact owner-scoped duplicates", () => {
    expect(normalizeBusinessDomain("https://www.Northstar.example/path")).toBe("northstar.example");
    const matches = matchLeadDiscoveryDuplicates([candidate], [{ id: "lead-1", company_name: "Different display name", website: "https://northstar.example/about" }]);
    expect(matches[0]?.duplicateLeadIds).toEqual(["lead-1"]);
    const repeated = matchLeadDiscoveryDuplicates([candidate, candidate], []);
    expect(repeated[1]?.duplicateCandidate).toBe(true);
  });

  it("hashes the exact serialized approved batch", () => {
    const batch = { candidates: [{ companyName: candidate.companyName, website: candidate.website, industry: candidate.industry, country: candidate.country, location: candidate.location, servicesRequired: candidate.servicesRequired, evidenceSummary: candidate.evidenceSummary, evidenceUrl: candidate.evidenceUrl }] };
    const first = serializeApprovedLeadDiscoveryBatch(batch);
    expect(serializeApprovedLeadDiscoveryBatch(batch)).toEqual(first);
    expect(serializeApprovedLeadDiscoveryBatch({ candidates: [{ ...batch.candidates[0]!, companyName: "Changed" }] }).digest).not.toBe(first.digest);
  });
});
