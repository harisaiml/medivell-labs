"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { archiveWebsitePageSchema, createWebsitePageSchema, updateWebsitePageSchema } from "./domain";

export type WebsitePageActionState = { error: string | null; success: string | null };
export const initialWebsitePageActionState: WebsitePageActionState = { error: null, success: null };

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}
function failure(error: string): WebsitePageActionState { return { error, success: null }; }
async function ownerContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}
function pageInput(formData: FormData) {
  return {
    name: formText(formData, "name"), url: formText(formData, "url"),
    pageType: formText(formData, "pageType"), status: formText(formData, "status"),
    campaign: formText(formData, "campaign"), notes: formText(formData, "notes"),
    lastReviewedOn: formText(formData, "lastReviewedOn"),
  };
}

export async function createWebsitePageAction(_previous: WebsitePageActionState, formData: FormData): Promise<WebsitePageActionState> {
  const parsed = createWebsitePageSchema.safeParse(pageInput(formData));
  if (!parsed.success) return failure(parsed.error.issues[0]?.message ?? "Check the page details and try again.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("website_pages").insert({
    owner_id: context.user.id, name: parsed.data.name, url: parsed.data.url, page_type: parsed.data.pageType,
    status: parsed.data.status, campaign: parsed.data.campaign, notes: parsed.data.notes,
    last_reviewed_on: parsed.data.lastReviewedOn,
  });
  if (error) return failure("Could not save this page. Review the details and try again.");
  revalidatePath("/website-pages");
  return { error: null, success: "Page added to your tracker." };
}

export async function updateWebsitePageAction(_previous: WebsitePageActionState, formData: FormData): Promise<WebsitePageActionState> {
  const parsed = updateWebsitePageSchema.safeParse({ id: formText(formData, "id"), ...pageInput(formData) });
  if (!parsed.success) return failure(parsed.error.issues[0]?.message ?? "Check the page details and try again.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { id, name, url, pageType, status, campaign, notes, lastReviewedOn } = parsed.data;
  const { data, error } = await context.supabase.from("website_pages").update({
    name, url, page_type: pageType, status, campaign, notes, last_reviewed_on: lastReviewedOn,
  }).eq("id", id).eq("owner_id", context.user.id).select("id").maybeSingle();
  if (error || !data) return failure("Could not update this page. Check that it is still available and try again.");
  revalidatePath("/website-pages");
  return { error: null, success: "Page details updated." };
}

export async function archiveWebsitePageAction(_previous: WebsitePageActionState, formData: FormData): Promise<WebsitePageActionState> {
  const parsed = archiveWebsitePageSchema.safeParse({ id: formText(formData, "id") });
  if (!parsed.success) return failure("Select a valid page to archive.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { data, error } = await context.supabase.from("website_pages").update({ status: "archived" })
    .eq("id", parsed.data.id).eq("owner_id", context.user.id).select("id").maybeSingle();
  if (error || !data) return failure("Could not archive this page. Check that it is still available and try again.");
  revalidatePath("/website-pages");
  return { error: null, success: "Page archived." };
}
