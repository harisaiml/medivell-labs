"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormActionState } from "@/lib/form-action-state";
import { isLeadMagnetFormat, leadMagnetContentTypes, leadMagnetIdSchema, leadMagnetMetadataSchema, maxLeadMagnetFileSize } from "./domain";

const bucketName = "agency-lead-magnets";

function textField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function failure(message: string): FormActionState { return { error: message, success: null }; }
function success(message: string): FormActionState { return { error: null, success: message }; }

async function ownerContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return !error && user ? { supabase, user } : null;
}

function safeFilename(original: string, extension: string) {
  const base = original.replace(/\.[^.]*$/, "").normalize("NFKC")
    .replace(/[\\/]/g, "_").replace(/[^\p{L}\p{N}._-]+/gu, "_").replace(/^\.+/, "").slice(0, 180);
  return `${base || "lead-magnet"}.${extension}`;
}

export async function uploadLeadMagnetAction(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const parsed = leadMagnetMetadataSchema.safeParse({ title: textField(formData, "title"), description: textField(formData, "description") });
  const fileValue = formData.get("file");
  if (!parsed.success || !(fileValue instanceof File)) return failure("Add a title and choose a supported document.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  if (fileValue.size < 1 || fileValue.size > maxLeadMagnetFileSize) return failure("Choose a non-empty file up to 20 MB.");

  const extension = fileValue.name.split(".").at(-1)?.toLowerCase();
  if (!isLeadMagnetFormat(extension)) return failure("Choose a supported document, spreadsheet, presentation, text file, or image.");
  const contentType = leadMagnetContentTypes[extension];
  if (fileValue.type && fileValue.type !== contentType && fileValue.type !== "application/octet-stream") {
    return failure("The file type does not match its extension. Rename or export the file correctly and try again.");
  }

  const id = randomUUID();
  const originalFilename = safeFilename(fileValue.name, extension);
  const storagePath = `${context.user.id}/${id}/${originalFilename}`;
  let bytes: ArrayBuffer;
  try { bytes = await fileValue.arrayBuffer(); }
  catch { return failure("Could not read this file. Choose it again and retry."); }
  const hash = createHash("sha256").update(Buffer.from(bytes)).digest("hex");

  const { error: uploadError } = await context.supabase.storage.from(bucketName).upload(storagePath, fileValue, {
    contentType,
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) return failure("Could not upload this file. Check the file size and try again.");

  const { error: insertError } = await context.supabase.from("lead_magnets").insert({
    id,
    owner_id: context.user.id,
    title: parsed.data.title,
    description: parsed.data.description,
    original_filename: originalFilename,
    file_format: extension,
    content_type: contentType,
    storage_path: storagePath,
    size_bytes: fileValue.size,
    sha256: hash,
  });
  if (insertError) {
    await context.supabase.storage.from(bucketName).remove([storagePath]);
    return failure("The file uploaded but could not be added to Lead Magnets. Please retry.");
  }
  revalidatePath("/lead-magnets");
  return success("Lead magnet saved.");
}

export async function deleteLeadMagnetAction(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const parsed = leadMagnetIdSchema.safeParse({ id: textField(formData, "id") });
  if (!parsed.success) return failure("This Lead Magnet could not be identified.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");

  const { data: asset, error: lookupError } = await context.supabase.from("lead_magnets")
    .select("id,storage_path").eq("id", parsed.data.id).eq("owner_id", context.user.id).maybeSingle();
  if (lookupError || !asset || !asset.storage_path.startsWith(`${context.user.id}/`)) return failure("Could not find this Lead Magnet.");

  const { error: storageError } = await context.supabase.storage.from(bucketName).remove([asset.storage_path]);
  if (storageError) return failure("Could not remove the stored file. The library entry was kept.");
  const { error: deleteError } = await context.supabase.from("lead_magnets").delete()
    .eq("id", asset.id).eq("owner_id", context.user.id);
  if (deleteError) return failure("The file was removed, but its library entry could not be removed. Refresh and retry.");

  revalidatePath("/lead-magnets");
  return success("Lead Magnet removed.");
}
