import { leadFormSchema, leadStatuses, type LeadStatus } from "./domain";

export const MAX_LEAD_IMPORT_ROWS = 100;
export const MAX_LEAD_IMPORT_FILE_BYTES = 5 * 1024 * 1024;

export const leadImportFields = [
  { key: "companyName", label: "Company" },
  { key: "contactName", label: "Contact name" },
  { key: "contactEmail", label: "Contact email" },
  { key: "contactPhone", label: "Phone" },
  { key: "website", label: "Website" },
  { key: "linkedinUrl", label: "LinkedIn URL" },
  { key: "instagramUrl", label: "Instagram URL" },
  { key: "otherSocialUrl", label: "Other social URL" },
  { key: "country", label: "Country" },
  { key: "location", label: "City / location" },
  { key: "industry", label: "Industry" },
  { key: "leadSource", label: "Lead source" },
  { key: "servicesRequired", label: "Services needed" },
  { key: "leadStatus", label: "Status" },
  { key: "notes", label: "Notes" },
] as const;

export type LeadImportField = (typeof leadImportFields)[number]["key"];
export type LeadImportTarget = LeadImportField | "additional";
export type ImportedLead = ReturnType<typeof leadFormSchema.parse>;

export type LeadImportPreviewRow = {
  rowNumber: number;
  preview: { companyName: string; contactName: string; contactEmail: string };
  record: ImportedLead | null;
  error: string | null;
};

export type LeadImportOutcome = { rowNumber: number; status: "imported" | "duplicate" | "failed" };
export type LeadImportActionState = { error: string | null; success: string | null; outcomes: LeadImportOutcome[] };
export const initialLeadImportActionState: LeadImportActionState = { error: null, success: null, outcomes: [] };

const aliases: Record<LeadImportField, string[]> = {
  companyName: ["company", "company name", "business", "business name", "organization", "organisation", "account"],
  contactName: ["name", "contact", "contact name", "full name", "person", "primary contact"],
  contactEmail: ["email", "email address", "contact email", "work email"],
  contactPhone: ["phone", "phone number", "mobile", "mobile number", "contact phone"],
  website: ["website", "company website", "domain", "web address"],
  linkedinUrl: ["linkedin", "linkedin url", "linkedin profile"],
  instagramUrl: ["instagram", "instagram url", "instagram profile"],
  otherSocialUrl: ["other social", "other social url", "facebook", "x twitter", "twitter"],
  country: ["country", "nation"],
  location: ["location", "city", "city location", "headquarters"],
  industry: ["industry", "sector", "business type"],
  leadSource: ["source", "lead source", "source channel", "how found"],
  servicesRequired: ["services", "service", "services required", "services needed", "requirements", "needs"],
  leadStatus: ["status", "lead status", "lead stage"],
  notes: ["notes", "note", "description", "comments", "details"],
};

function normalizedHeader(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").trim();
}

const aliasesByHeader = new Map<string, LeadImportField>();
for (const field of leadImportFields) {
  aliasesByHeader.set(normalizedHeader(field.label), field.key);
  for (const alias of aliases[field.key]) aliasesByHeader.set(normalizedHeader(alias), field.key);
}

export function autoMapLeadHeaders(headers: string[]): LeadImportTarget[] {
  const used = new Set<LeadImportField>();
  return headers.map((header) => {
    const guessed = aliasesByHeader.get(normalizedHeader(header));
    if (!guessed || used.has(guessed)) return "additional";
    used.add(guessed);
    return guessed;
  });
}

export function detectCsvDelimiter(input: string): string {
  const counts = new Map([[",", 0], [";", 0], ["\t", 0]]);
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"') {
      if (quoted && input[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && (character === "\r" || character === "\n")) break;
    else if (!quoted && counts.has(character)) counts.set(character, (counts.get(character) ?? 0) + 1);
  }
  return [...counts].sort((left, right) => right[1] - left[1])[0]?.[0] ?? ",";
}

export function parseCsv(input: string, delimiter = detectCsvDelimiter(input)): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') { cell += '"'; index += 1; }
      else if (character === '"') quoted = false;
      else cell += character;
      continue;
    }
    if (character === '"' && cell === "") { quoted = true; continue; }
    if (character === delimiter) { row.push(cell); cell = ""; continue; }
    if (character === "\r" || character === "\n") {
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      continue;
    }
    cell += character;
  }
  if (quoted) throw new Error("The CSV contains a quoted field that was never closed.");
  if (cell || row.length) {
    row.push(cell);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  return rows;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function statusValue(value: string): LeadStatus | string {
  const candidate = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (candidate === "") return "new";
  return leadStatuses.find((status) => status === candidate) ?? value;
}

export function prepareLeadImportRows(
  headers: string[],
  dataRows: unknown[][],
  mapping: LeadImportTarget[],
): LeadImportPreviewRow[] {
  const seenEmails = new Map<string, number>();
  const prepared: LeadImportPreviewRow[] = [];

  let leadRowCount = 0;
  dataRows.forEach((values, index) => {
    if (!values.some((value) => cellText(value))) return;
    if (leadRowCount >= MAX_LEAD_IMPORT_ROWS) return;
    leadRowCount += 1;
    const lead: Record<string, unknown> = { servicesRequired: "", leadStatus: "new" };
    const additional: Array<[string, string]> = [];

    headers.forEach((header, column) => {
      const value = cellText(values[column]);
      if (!value) return;
      const target = mapping[column] ?? "additional";
      if (target === "additional") additional.push([header.trim() || `Column ${column + 1}`, value]);
      else lead[target] = target === "leadStatus" ? statusValue(value) : value;
    });

    const extraNotes = additional.map(([header, value]) => `${header}: ${value}`).join("\n");
    const existingNotes = typeof lead.notes === "string" ? lead.notes : "";
    if (extraNotes) lead.notes = [existingNotes, "Additional spreadsheet details:", extraNotes].filter(Boolean).join("\n");
    const preview = {
      companyName: typeof lead.companyName === "string" ? lead.companyName : "",
      contactName: typeof lead.contactName === "string" ? lead.contactName : "",
      contactEmail: typeof lead.contactEmail === "string" ? lead.contactEmail : "",
    };
    const parsed = leadFormSchema.safeParse(lead);
    if (!parsed.success) {
      prepared.push({ rowNumber: index + 2, preview, record: null, error: parsed.error.issues[0]?.message ?? "Check this row's lead details." });
      return;
    }

    const email = parsed.data.contactEmail?.toLowerCase();
    const duplicateRow = email ? seenEmails.get(email) : undefined;
    if (email && duplicateRow) {
      prepared.push({ rowNumber: index + 2, preview, record: null, error: `Duplicate email also appears on row ${duplicateRow}.` });
      return;
    }
    if (email) seenEmails.set(email, index + 2);
    prepared.push({ rowNumber: index + 2, preview, record: parsed.data, error: null });
  });

  return prepared;
}
