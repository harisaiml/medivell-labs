import { describe, expect, it } from "vitest";
import { dealFormSchema, followUpFormSchema, leadFormSchema, serializeCsv } from "./domain";

describe("CRM lead validation", () => {
  it("normalizes email and service list", () => {
    const parsed = leadFormSchema.parse({
      companyName: " Medivell Labs ", contactName: " Sam Owner ", contactEmail: " SAM@EXAMPLE.COM ",
      servicesRequired: "Brand, Web, Brand", leadStatus: "new",
    });
    expect(parsed.contactEmail).toBe("sam@example.com");
    expect(parsed.servicesRequired).toEqual(["Brand", "Web"]);
  });

  it("rejects invalid urls and missing company", () => {
    expect(leadFormSchema.safeParse({ companyName: "A", contactName: "Bo", website: "example.com", leadStatus: "new" }).success).toBe(false);
  });

  it("accepts supported deal currencies and rejects negative values", () => {
    const input = { leadId: "a3b83e36-c10c-4ffc-8bd4-55f604442dab", title: "Website", amount: "1250.50", currencyCode: "PKR", expectedCloseDate: "2026-12-31" };
    expect(dealFormSchema.parse(input).amount).toBe(1250.5);
    expect(dealFormSchema.safeParse({ ...input, amount: "-1" }).success).toBe(false);
    expect(dealFormSchema.safeParse({ ...input, currencyCode: "XYZ" }).success).toBe(false);
  });

  it("requires an ISO timestamp for follow-ups", () => {
    expect(followUpFormSchema.safeParse({ leadId: "a3b83e36-c10c-4ffc-8bd4-55f604442dab", dueAt: "2026-12-15T04:00:00.000Z", note: "Call" }).success).toBe(true);
    expect(followUpFormSchema.safeParse({ leadId: "a3b83e36-c10c-4ffc-8bd4-55f604442dab", dueAt: "2026-12-15 09:00", note: "Call" }).success).toBe(false);
  });
});

describe("CRM CSV serialization", () => {
  it("quotes commas, quotes, and line breaks", () => {
    expect(serializeCsv([["Company", "Notes"], ["A, Inc.", "She said \"yes\"\nnext"]])).toBe('"Company","Notes"\r\n"A, Inc.","She said ""yes""\nnext"');
  });

  it("neutralizes spreadsheet formulas", () => {
    expect(serializeCsv([["=1+1", "  @SUM(A1:A2)"]])).toBe('"\'=1+1","\'  @SUM(A1:A2)"');
  });
});
