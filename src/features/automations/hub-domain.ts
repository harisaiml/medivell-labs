import { z } from "zod";

export const noteColors = ["lime", "violet", "blue", "pink", "amber", "neutral"] as const;
export const workflowPlatforms = ["n8n", "make", "zapier", "other"] as const;
export const workflowFormats = ["json", "yaml", "yml", "md", "txt"] as const;

const optionalText = (limit: number) => z.string().trim().max(limit).transform((value) => value || null);

export const workflowNoteSchema = z.object({
  id: z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.uuid().optional()),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(5000).default(""),
  color: z.enum(noteColors),
});

export const workflowNoteIdSchema = z.object({ id: z.uuid() });

export const workflowAssetMetadataSchema = z.object({
  displayName: z.string().trim().min(1).max(140),
  platform: z.enum(workflowPlatforms),
  description: optionalText(2000),
});

export const workflowAssetIdSchema = z.object({ id: z.uuid() });

export type WorkflowNoteColor = typeof noteColors[number];
export type WorkflowPlatform = typeof workflowPlatforms[number];
export type WorkflowFormat = typeof workflowFormats[number];

export type WorkflowNote = {
  id: string;
  title: string;
  body: string;
  color: WorkflowNoteColor;
  created_at: string;
  updated_at: string;
};

export type WorkflowAsset = {
  id: string;
  display_name: string;
  platform: WorkflowPlatform;
  description: string | null;
  original_filename: string;
  file_format: WorkflowFormat;
  size_bytes: number;
  created_at: string;
};
