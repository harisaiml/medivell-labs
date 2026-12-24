import { describe, expect, it } from "vitest";
import { documentExtension, entrySchema, labelSchema, webLinkSchema } from "./domain";

describe("Sales Ops entries", () => {
  it("accepts web links and rejects unsupported schemes and embedded credentials", () => {
    expect(webLinkSchema.safeParse("https://www.loom.com/share/abc").success).toBe(true);
    expect(webLinkSchema.safeParse("https://drive.google.com/file/d/abc").success).toBe(true);
    for (const value of ["javascript:alert(1)", "file:///tmp/a", "https://user:pass@example.com"]) {
      expect(webLinkSchema.safeParse(value).success).toBe(false);
    }
  });
  it("validates and deduplicates labels", () => {
    const id = "550e8400-e29b-41d4-a716-446655440000";
    const result = entrySchema.parse({ title: " Contract ", type: "Contract", notes: "", labelIds: [id, id] });
    expect(result).toEqual({ title: "Contract", type: "Contract", notes: null, labelIds: [id] });
    expect(entrySchema.safeParse({ title: "", type: "Contract", notes: "", labelIds: [] }).success).toBe(false);
    expect(labelSchema.safeParse({ name: " " }).success).toBe(false);
  });
  it("recognizes supported document extensions", () => {
    expect(documentExtension("agreement.DOCX")).toBe("docx");
    expect(documentExtension("proposal.pdf")).toBe("pdf");
    expect(documentExtension("script.exe")).toBeNull();
    expect(documentExtension("README")).toBeNull();
  });
});
