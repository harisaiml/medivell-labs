"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { workflowAssetIdSchema, workflowAssetMetadataSchema, workflowFormats, workflowNoteIdSchema, workflowNoteSchema } from "./hub-domain";

const bucketName = "agency-workflow-library";
const maxFileSize = 2_000_000;
const mimeByFormat = {
  json: "application/json",
  yaml: "application/yaml",
  yml: "application/yaml",
  md: "text/markdown",
  txt: "text/plain",
} as const;

export type WorkflowActionState = { error: string | null; success: string | null };
export const initialWorkflowActionState: WorkflowActionState = { error: null, success: null };

function textField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function failure(message: string): WorkflowActionState { return { error: message, success: null }; }
function success(message: string): WorkflowActionState { return { error: null, success: message }; }

async function ownerContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return !error && user ? { supabase, user } : null;
}

export async function saveWorkflowNoteAction(_previous: WorkflowActionState, formData: FormData): Promise<WorkflowActionState> {
  const parsed = workflowNoteSchema.safeParse({
    id: textField(formData, "id"),
    title: textField(formData, "title"),
    body: textField(formData, "body"),
    color: textField(formData, "color"),
  });
  if (!parsed.success) return failure("Enter a title, note under 5,000 characters, and a valid color.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");

  const { id, ...note } = parsed.data;
  const result = id
    ? await context.supabase.from("workflow_notes").update(note).eq("id", id).eq("owner_id", context.user.id).select("id").maybeSingle()
    : await context.supabase.from("workflow_notes").insert({ ...note, owner_id: context.user.id }).select("id").single();
  if (result.error || !result.data) return failure("Could not save this note. Try again.");
  revalidatePath("/automations");
  return success("Note saved.");
}

export async function deleteWorkflowNoteAction(_previous: WorkflowActionState, formData: FormData): Promise<WorkflowActionState> {
  const parsed = workflowNoteIdSchema.safeParse({ id: textField(formData, "id") });
  if (!parsed.success) return failure("This note could not be identified.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error, count } = await context.supabase.from("workflow_notes").delete({ count: "exact" })
    .eq("id", parsed.data.id).eq("owner_id", context.user.id);
  if (error || count === 0) return failure("Could not delete this note. Refresh and try again.");
  revalidatePath("/automations");
  return success("Note deleted.");
}

function safeFilename(original: string, extension: string) {
  const base = original.replace(/\.[^.]*$/, "").normalize("NFKC")
    .replace(/[\\/]/g, "_").replace(/[^\p{L}\p{N}._-]+/gu, "_").replace(/^\.+/, "").slice(0, 150);
  return `${base || "workflow"}.${extension}`;
}

export async function uploadWorkflowAssetAction(_previous: WorkflowActionState, formData: FormData): Promise<WorkflowActionState> {
  const parsed = workflowAssetMetadataSchema.safeParse({
    displayName: textField(formData, "displayName"),
    platform: textField(formData, "platform"),
    description: textField(formData, "description"),
  });
  const fileValue = formData.get("file");
  if (!parsed.success || !(fileValue instanceof File)) return failure("Add a name, platform, and workflow file.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  if (fileValue.size < 1 || fileValue.size > maxFileSize) return failure("Choose a non-empty text workflow file up to 2 MB.");
  const extension = fileValue.name.split(".").at(-1)?.toLowerCase();
  if (!extension || !workflowFormats.includes(extension as typeof workflowFormats[number])) {
    return failure("Supported files: JSON, YAML, Markdown, and plain text.");
  }

  let bytes: ArrayBuffer;
  let content: string;
  try {
    bytes = await fileValue.arrayBuffer();
    content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return failure("The workflow file must contain valid UTF-8 text.");
  }
  if (content.includes("\u0000")) return failure("The workflow file must be plain text.");
  if (extension === "json") {
    try { JSON.parse(content); } catch { return failure("This JSON file is not valid. Fix it and try again."); }
  }

  const id = randomUUID();
  const originalFilename = safeFilename(fileValue.name, extension);
  const storagePath = `${context.user.id}/${id}/${originalFilename}`;
  const hash = createHash("sha256").update(Buffer.from(bytes)).digest("hex");
  const { error: uploadError } = await context.supabase.storage.from(bucketName).upload(storagePath, fileValue, {
    contentType: mimeByFormat[extension as keyof typeof mimeByFormat],
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) return failure("Could not upload this workflow file. Check the file format and try again.");

  const { error: insertError } = await context.supabase.from("workflow_assets").insert({
    id,
    owner_id: context.user.id,
    display_name: parsed.data.displayName,
    platform: parsed.data.platform,
    description: parsed.data.description,
    original_filename: originalFilename,
    file_format: extension as typeof workflowFormats[number],
    content_type: mimeByFormat[extension as keyof typeof mimeByFormat],
    storage_path: storagePath,
    size_bytes: fileValue.size,
    sha256: hash,
  });
  if (insertError) {
    await context.supabase.storage.from(bucketName).remove([storagePath]);
    return failure("The file uploaded but could not be added to the library. Please retry.");
  }
  revalidatePath("/automations");
  return success("Workflow added to your library.");
}

export async function deleteWorkflowAssetAction(_previous: WorkflowActionState, formData: FormData): Promise<WorkflowActionState> {
  const parsed = workflowAssetIdSchema.safeParse({ id: textField(formData, "id") });
  if (!parsed.success) return failure("This workflow could not be identified.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { data: asset, error: lookupError } = await context.supabase.from("workflow_assets")
    .select("id,storage_path").eq("id", parsed.data.id).eq("owner_id", context.user.id).maybeSingle();
  if (lookupError || !asset || !asset.storage_path.startsWith(`${context.user.id}/`)) return failure("Could not find this workflow in your library.");
  const { error: storageError } = await context.supabase.storage.from(bucketName).remove([asset.storage_path]);
  if (storageError) return failure("Could not remove the stored file. No library entry was removed.");
  const { error: deleteError } = await context.supabase.from("workflow_assets").delete()
    .eq("id", asset.id).eq("owner_id", context.user.id);
  if (deleteError) return failure("The file was removed, but its library entry could not be removed. Refresh and retry.");
  revalidatePath("/automations");
  return success("Workflow removed from your library.");
}
