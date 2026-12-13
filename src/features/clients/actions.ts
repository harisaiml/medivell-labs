"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { convertWonDealSchema, toggleOnboardingItemSchema, updateClientStatusSchema } from "./domain";

export type ClientActionState = { error: string | null; success: string | null };
export const initialClientActionState: ClientActionState = { error: null, success: null };

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function failure(error: string): ClientActionState {
  return { error, success: null };
}

async function ownerContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

export async function convertWonDealAction(_previous: ClientActionState, formData: FormData): Promise<ClientActionState> {
  const parsed = convertWonDealSchema.safeParse({ dealId: formText(formData, "dealId") });
  if (!parsed.success) return failure("Select a valid won deal.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");

  const { data: deal, error: dealError } = await context.supabase.from("deals").select("lead_id")
    .eq("id", parsed.data.dealId).eq("owner_id", context.user.id).eq("stage", "won").maybeSingle();
  if (dealError || !deal) return failure("Only a won deal from an active lead can become a client.");

  const [{ data: lead, error: leadError }, { data: contact, error: contactError }] = await Promise.all([
    context.supabase.from("leads").select("company_name, website").eq("id", deal.lead_id)
      .eq("owner_id", context.user.id).is("deleted_at", null).maybeSingle(),
    context.supabase.from("contacts").select("name, email, phone").eq("lead_id", deal.lead_id)
      .eq("owner_id", context.user.id).eq("is_primary", true).maybeSingle(),
  ]);
  if (leadError || contactError || !lead || !contact) return failure("Could not read the source lead and primary contact.");

  const { data: client, error } = await context.supabase.from("clients").insert({
    owner_id: context.user.id,
    lead_id: deal.lead_id,
    deal_id: parsed.data.dealId,
    company_name: lead.company_name,
    primary_contact_name: contact.name,
    primary_contact_email: contact.email,
    primary_contact_phone: contact.phone,
    website: lead.website,
  }).select("id").single();

  if (error) {
    return failure(error.code === "23505" ? "This lead is already a client." : "Could not convert this deal. Confirm it is still won and try again.");
  }
  revalidatePath("/clients");
  revalidatePath(`/clients/${client.id}`);
  revalidatePath("/crm");
  return { error: null, success: `${lead.company_name} added. The onboarding checklist is ready.` };
}

export async function updateClientStatusAction(_previous: ClientActionState, formData: FormData): Promise<ClientActionState> {
  const parsed = updateClientStatusSchema.safeParse({
    clientId: formText(formData, "clientId"), status: formText(formData, "status"),
  });
  if (!parsed.success) return failure("Choose a valid client status.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("clients").update({ status: parsed.data.status })
    .eq("id", parsed.data.clientId).eq("owner_id", context.user.id);
  if (error) return failure("Could not update this client. Try again.");
  revalidatePath("/clients");
  revalidatePath(`/clients/${parsed.data.clientId}`);
  return { error: null, success: "Client status updated." };
}

export async function toggleOnboardingItemAction(_previous: ClientActionState, formData: FormData): Promise<ClientActionState> {
  const parsed = toggleOnboardingItemSchema.safeParse({
    clientId: formText(formData, "clientId"),
    itemId: formText(formData, "itemId"),
    completed: formText(formData, "completed"),
  });
  if (!parsed.success) return failure("Invalid onboarding checklist update.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("client_onboarding_items")
    .update({ completed_at: parsed.data.completed ? new Date().toISOString() : null })
    .eq("id", parsed.data.itemId).eq("client_id", parsed.data.clientId).eq("owner_id", context.user.id);
  if (error) return failure("Could not update this checklist item. Try again.");
  revalidatePath(`/clients/${parsed.data.clientId}`);
  revalidatePath("/clients");
  return { error: null, success: parsed.data.completed ? "Checklist item completed." : "Checklist item reopened." };
}
