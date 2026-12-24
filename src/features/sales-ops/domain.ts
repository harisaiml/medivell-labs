import { z } from "zod";
import { leadMagnetContentTypes } from "../lead-magnets/domain";

export const salesTypes = ["Contract", "VSL", "Loom video", "Drive link", "Other"] as const;
export const documentFormats = ["pdf", "doc", "docx", "odt", "rtf", "txt", "ppt", "pptx", "xls", "xlsx", "csv"] as const;
export type DocumentFormat = typeof documentFormats[number];
export const documentContentType = (format: DocumentFormat) => leadMagnetContentTypes[format];
export const documentAccept = documentFormats.map((format) => `.${format}`).join(",");
export const maxDocumentBytes = 20_000_000;

export const webLinkSchema = z.string().trim().max(2048).url().refine((value) => {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}, "Use an HTTP or HTTPS link.");

export const entrySchema = z.object({
  title: z.string().trim().min(1).max(140),
  type: z.enum(salesTypes),
  notes: z.string().trim().max(2000).transform((value) => value || null),
  labelIds: z.array(z.uuid()).max(20).transform((ids) => [...new Set(ids)]),
});
export const labelSchema = z.object({ name: z.string().trim().min(1).max(60) });
export const idSchema = z.uuid();

export type SalesLabel = { id: string; name: string };
export type SalesEntry = {
  id: string; title: string; type: typeof salesTypes[number]; notes: string | null;
  url: string | null; original_filename: string | null; created_at: string; labelIds: string[];
};

export function documentExtension(name: string): DocumentFormat | null {
  const extension = name.includes(".") ? name.split(".").at(-1)?.toLowerCase() : undefined;
  return extension && (documentFormats as readonly string[]).includes(extension) ? extension as DocumentFormat : null;
}
