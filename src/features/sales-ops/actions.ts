"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormActionState } from "@/lib/form-action-state";
import { documentContentType, documentExtension, entrySchema, idSchema, labelSchema, maxDocumentBytes, webLinkSchema } from "./domain";

const bucket = "agency-sales-ops";
const fail = (error: string): FormActionState => ({ error, success: null });
const done = (success: string): FormActionState => ({ error: null, success });
const field = (data: FormData, key: string) => typeof data.get(key) === "string" ? String(data.get(key)) : "";

async function owner() {
  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  return user && !error ? { db, id: user.id } : null;
}

export async function saveSalesEntryAction(data: FormData): Promise<FormActionState> {
  const parsed = entrySchema.safeParse({
    title: field(data, "title"), type: field(data, "type"), notes: field(data, "notes"),
    labelIds: data.getAll("labelIds"),
  });
  if (!parsed.success) return fail("Check the title, type, notes and labels.");
  const context = await owner();
  if (!context) return fail("Sign in again to continue.");
  const { db, id: ownerId } = context;
  const editing = field(data, "editing") === "true";
  const suppliedId = field(data, "id");
  if ((editing || suppliedId) && !idSchema.safeParse(suppliedId).success) return fail("Invalid entry.");
  const id = suppliedId || randomUUID();
  let url: string | null = null;
  let path: string | null = null;
  let filename: string | null = null;

  if (editing) {
    const { data: existing } = await db.from("sales_ops_entries").select("storage_path,url")
      .eq("id", id).eq("owner_id", ownerId).maybeSingle();
    if (!existing) return fail("Entry not found.");
    if (existing.url) {
      const link = webLinkSchema.safeParse(field(data, "url"));
      if (!link.success) return fail("Enter a valid HTTP or HTTPS link.");
      url = link.data;
    }
  } else if (field(data, "mode") === "file") {
    filename = field(data, "filename").split(/[\\/]/).at(-1)?.replace(/[\x00-\x1f\x7f]/g, "").slice(0, 255) || null;
    const extension = filename && documentExtension(filename);
    if (!extension || !suppliedId) return fail("Choose a supported document.");
    path = `${ownerId}/${id}/document.${extension}`;
    const { data: objects, error } = await db.storage.from(bucket).list(`${ownerId}/${id}`, { search: `document.${extension}`, limit: 10 });
    const object = objects?.find((item) => item.name === `document.${extension}`);
    const size = Number(object?.metadata?.size);
    if (error || !object || !Number.isFinite(size) || size < 1 || size > maxDocumentBytes ||
      object.metadata?.mimetype !== documentContentType(extension)) return fail("The uploaded document could not be verified.");
  } else {
    const link = webLinkSchema.safeParse(field(data, "url"));
    if (!link.success) return fail("Enter a valid HTTP or HTTPS link.");
    url = link.data;
  }
  const result = await db.rpc("save_sales_ops_entry", {
    p_id: id, p_title: parsed.data.title, p_type: parsed.data.type, p_notes: parsed.data.notes,
    p_url: url, p_storage_path: path, p_filename: filename, p_label_ids: parsed.data.labelIds, p_update: editing,
  });
  if (result.error) return fail("Could not save the entry. Check the labels and try again.");
  revalidatePath("/sales-ops");
  return done(editing ? "Entry updated." : "Entry saved.");
}

export async function saveSalesLabelAction(data: FormData): Promise<FormActionState> {
  const parsed = labelSchema.safeParse({ name: field(data, "name") });
  const id = field(data, "id");
  if (!parsed.success || (id && !idSchema.safeParse(id).success)) return fail("Enter a label name up to 60 characters.");
  const context = await owner();
  if (!context) return fail("Sign in again to continue.");
  const result = id
    ? await context.db.from("sales_ops_labels").update({ name: parsed.data.name }).eq("id", id).eq("owner_id", context.id).select("id").maybeSingle()
    : await context.db.from("sales_ops_labels").insert({ owner_id: context.id, name: parsed.data.name }).select("id").single();
  if (result.error || !result.data) return fail("Could not save the label. Names must be unique.");
  revalidatePath("/sales-ops");
  return done(id ? "Label renamed." : "Label created.");
}

export async function deleteSalesEntryAction(data: FormData): Promise<FormActionState> {
  const id = idSchema.safeParse(field(data, "id"));
  if (!id.success) return fail("Invalid entry.");
  const context = await owner();
  if (!context) return fail("Sign in again to continue.");
  const { data: entry, error } = await context.db.from("sales_ops_entries").delete()
    .eq("id", id.data).eq("owner_id", context.id).select("storage_path").maybeSingle();
  if (error || !entry) return fail("Could not remove the entry.");
  if (entry.storage_path?.startsWith(`${context.id}/`)) {
    const removal = await context.db.storage.from(bucket).remove([entry.storage_path]);
    if (removal.error) {
      revalidatePath("/sales-ops");
      return done("Entry removed. Stored file cleanup could not be completed.");
    }
  }
  revalidatePath("/sales-ops");
  return done("Entry removed.");
}
