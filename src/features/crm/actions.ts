"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  activityFormSchema, dealFormSchema, dealStageSchema, followUpFormSchema,
  followUpIdSchema, leadFormSchema, leadStatusSchema, updateLeadFormSchema,
} from "./domain";

export type ActionState = { error: string | null; success: string | null };
export const initialActionState: ActionState = { error: null, success: null };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function leadValues(formData: FormData) {
  return {
    companyName: text(formData, "companyName"), contactName: text(formData, "contactName"),
    contactEmail: text(formData, "contactEmail"), contactPhone: text(formData, "contactPhone"),
    website: text(formData, "website"), linkedinUrl: text(formData, "linkedinUrl"),
    instagramUrl: text(formData, "instagramUrl"), otherSocialUrl: text(formData, "otherSocialUrl"),
    country: text(formData, "country"), location: text(formData, "location"),
    industry: text(formData, "industry"), leadSource: text(formData, "leadSource"),
    servicesRequired: text(formData, "servicesRequired"), leadStatus: text(formData, "leadStatus"),
    notes: text(formData, "notes"),
  };
}

async function authContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

function actionError(message = "Could not save this change. Review the fields and try again."): ActionState {
  return { error: message, success: null };
}

function leadRpcValues(value: ReturnType<typeof leadFormSchema.parse>) {
  return {
    p_company_name: value.companyName,
    p_contact_name: value.contactName,
    p_contact_email: value.contactEmail,
    p_contact_phone: value.contactPhone,
    p_website: value.website,
    p_linkedin_url: value.linkedinUrl,
    p_instagram_url: value.instagramUrl,
    p_other_social_url: value.otherSocialUrl,
    p_country: value.country,
    p_location: value.location,
    p_industry: value.industry,
    p_lead_source: value.leadSource,
    p_services_required: value.servicesRequired,
    p_status: value.leadStatus,
    p_notes: value.notes,
  };
}

export async function createLeadAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = leadFormSchema.safeParse(leadValues(formData));
  if (!parsed.success) return actionError("Check the lead details. Company, contact, status, and URLs must be valid.");
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.rpc("create_crm_lead", leadRpcValues(parsed.data));
  if (error) return actionError(error.code === "23505" ? "That contact email is already used by another lead." : undefined);
  revalidatePath("/crm");
  return { error: null, success: "Lead added." };
}

export async function updateLeadAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const value = updateLeadFormSchema.safeParse({ ...leadValues(formData), leadId: text(formData, "leadId") });
  if (!value.success) return actionError("Check the lead details and try again.");
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { leadId, ...lead } = value.data;
  const { error } = await context.supabase.rpc("update_crm_lead", { p_lead_id: leadId, ...leadRpcValues(lead) });
  if (error) return actionError(error.code === "23505" ? "That contact email is already used by another lead." : undefined);
  revalidatePath("/crm");
  return { error: null, success: "Lead updated." };
}

export async function createDealAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = dealFormSchema.safeParse({
    leadId: text(formData, "leadId"), title: text(formData, "title"), amount: text(formData, "amount"),
    currencyCode: text(formData, "currencyCode"), expectedCloseDate: text(formData, "expectedCloseDate"),
  });
  if (!parsed.success) return actionError("Check the deal title, lead, amount, currency, and close date.");
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("deals").insert({
    owner_id: context.user.id, lead_id: parsed.data.leadId, title: parsed.data.title,
    amount: parsed.data.amount, currency_code: parsed.data.currencyCode,
    expected_close_date: parsed.data.expectedCloseDate,
  });
  if (error) return actionError();
  revalidatePath("/crm");
  return { error: null, success: "Deal added." };
}

export async function updateDealStageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = dealStageSchema.safeParse({ dealId: text(formData, "dealId"), stage: text(formData, "stage") });
  if (!parsed.success) return actionError("Choose a valid pipeline stage.");
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("deals").update({ stage: parsed.data.stage })
    .eq("id", parsed.data.dealId).eq("owner_id", context.user.id);
  if (error) return actionError();
  revalidatePath("/crm");
  return { error: null, success: "Pipeline stage updated." };
}

export async function updateLeadStatusAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = leadStatusSchema.safeParse({ leadId: text(formData, "leadId"), leadStatus: text(formData, "leadStatus") });
  if (!parsed.success) return actionError("Choose a valid lead status.");
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("leads").update({ status: parsed.data.leadStatus })
    .eq("id", parsed.data.leadId).eq("owner_id", context.user.id).is("deleted_at", null);
  if (error) return actionError();
  revalidatePath("/crm");
  return { error: null, success: "Lead status updated." };
}

export async function addActivityAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = activityFormSchema.safeParse({
    leadId: text(formData, "leadId"), kind: text(formData, "kind"), summary: text(formData, "summary"),
  });
  if (!parsed.success) return actionError("Choose a lead and add a short activity note.");
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("activities").insert({
    owner_id: context.user.id, lead_id: parsed.data.leadId, kind: parsed.data.kind, summary: parsed.data.summary,
  });
  if (error) return actionError();
  revalidatePath("/crm");
  return { error: null, success: "Activity recorded." };
}

export async function addFollowUpAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = followUpFormSchema.safeParse({
    leadId: text(formData, "leadId"), dueAt: text(formData, "dueAt"), note: text(formData, "note"),
  });
  if (!parsed.success || Date.parse(parsed.data.dueAt) <= Date.now()) return actionError("Choose a future date and add a reminder note.");
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("follow_ups").insert({
    owner_id: context.user.id, lead_id: parsed.data.leadId, due_at: parsed.data.dueAt, note: parsed.data.note,
  });
  if (error) return actionError();
  revalidatePath("/crm");
  return { error: null, success: "Follow-up scheduled." };
}

export async function completeFollowUpAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = followUpIdSchema.safeParse({ followUpId: text(formData, "followUpId") });
  if (!parsed.success) return actionError();
  const context = await authContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("follow_ups").update({ completed_at: new Date().toISOString() })
    .eq("id", parsed.data.followUpId).eq("owner_id", context.user.id).is("completed_at", null);
  if (error) return actionError();
  revalidatePath("/crm");
  return { error: null, success: "Follow-up completed." };
}
