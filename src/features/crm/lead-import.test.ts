import { describe, expect, it } from "vitest";
import { autoMapLeadHeaders, detectCsvDelimiter, parseCsv, prepareLeadImportRows } from "./lead-import";

describe("CRM lead spreadsheet import", () => {
  it("parses quoted commas, escaped quotes, embedded newlines, and a UTF-8 BOM", () => {
    expect(parseCsv('\uFEFFCompany,Contact,Notes\r\n"Bright, Labs",Ada,"Said ""hello""\nFollow up"')).toEqual([
      ["Company", "Contact", "Notes"],
      ["Bright, Labs", "Ada", 'Said "hello"\nFollow up'],
    ]);
  });

  it("detects semicolon-delimited CSV exports", () => {
    const source = "Company;Email;Country\nMedivell;hello@example.com;Pakistan";
    expect(detectCsvDelimiter(source)).toBe(";");
    expect(parseCsv(source)).toEqual([
      ["Company", "Email", "Country"],
      ["Medivell", "hello@example.com", "Pakistan"],
    ]);
  });

  it("rejects an unclosed quoted field", () => {
    expect(() => parseCsv('Company,Notes\nMedivell,"unfinished')).toThrow("quoted field that was never closed");
  });

  it("maps common column names and preserves extra columns in notes", () => {
    const headers = ["Company Name", "Full Name", "Email Address", "Website", "Specialty"];
    const mapping = autoMapLeadHeaders(headers);
    const [row] = prepareLeadImportRows(headers, [["Medivell Labs", "Haris", "HARIS@example.com", "https://medivell.example", "Healthcare"]], mapping);

    expect(mapping).toEqual(["companyName", "contactName", "contactEmail", "website", "additional"]);
    expect(row?.record).toMatchObject({
      companyName: "Medivell Labs",
      contactName: "Haris",
      contactEmail: "haris@example.com",
      website: "https://medivell.example",
      leadStatus: "new",
      notes: "Additional spreadsheet details:\nSpecialty: Healthcare",
    });
    expect(row?.error).toBeNull();
  });

  it("reports invalid rows and repeated email addresses with their spreadsheet row numbers", () => {
    const headers = ["Company", "Contact name", "Email", "Website"];
    const mapping = autoMapLeadHeaders(headers);
    const rows = prepareLeadImportRows(headers, [
      ["Valid Co", "Ada", "same@example.com", "https://valid.example"],
      ["Invalid Co", "Grace", "bad@example.com", "not-a-url"],
      ["Second Co", "Lin", "SAME@example.com", "https://second.example"],
      ["", "", "", ""],
    ], mapping);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ rowNumber: 2, error: null });
    expect(rows[1]).toMatchObject({ rowNumber: 3, record: null });
    expect(rows[2]).toMatchObject({ rowNumber: 4, record: null, error: "Duplicate email also appears on row 2." });
  });
});
