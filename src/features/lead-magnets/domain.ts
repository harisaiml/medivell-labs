import { z } from "zod";

export const leadMagnetFormats = [
  "pdf", "doc", "docx", "odt", "rtf", "txt", "md", "csv", "xls", "xlsx", "ods",
  "ppt", "pptx", "odp", "json", "xml", "yaml", "yml", "html", "htm",
  "jpg", "jpeg", "png", "gif", "webp", "avif", "bmp",
] as const;

export type LeadMagnetFormat = typeof leadMagnetFormats[number];

export const leadMagnetContentTypes = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  odt: "application/vnd.oasis.opendocument.text",
  rtf: "application/rtf",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odp: "application/vnd.oasis.opendocument.presentation",
  json: "application/json",
  xml: "application/xml",
  yaml: "application/yaml",
  yml: "application/yaml",
  html: "text/html",
  htm: "text/html",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
} as const satisfies Record<LeadMagnetFormat, string>;

export const leadMagnetAccept = leadMagnetFormats.map((format) => `.${format}`).join(",");
export const maxLeadMagnetFileSize = 20_000_000;

export const leadMagnetMetadataSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(2000).transform((value) => value || null),
});

export const leadMagnetIdSchema = z.object({ id: z.uuid() });

export function isLeadMagnetFormat(value: string | undefined): value is LeadMagnetFormat {
  return Boolean(value && (leadMagnetFormats as readonly string[]).includes(value));
}

export type LeadMagnet = {
  id: string;
  title: string;
  description: string | null;
  original_filename: string;
  file_format: LeadMagnetFormat;
  content_type: string;
  size_bytes: number;
  created_at: string;
};
