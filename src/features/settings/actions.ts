"use server";

import { revalidatePath } from "next/cache";
import { getAiEnv } from "@/lib/ai/env";
import { assertModelCapability, capabilitySource } from "@/lib/ai/capabilities";
import { createClient } from "@/lib/supabase/server";
import { aiConfigFormSchema, ownerBudgetFormSchema, workspaceProfileSchema } from "./domain";

export type SettingsActionState = { error: string | null; success: string | null };
export const initialSettingsActionState: SettingsActionState = { error: null, success: null };

function field(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function actionError(message: string): SettingsActionState {
  return { error: message, success: null };
}

async function ownerContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return !error && user ? { supabase, user } : null;
}

export async function saveAiConfigAction(_previous: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const parsed = aiConfigFormSchema.safeParse({
    agentKey: field(formData, "agentKey"),
    provider: field(formData, "provider"),
    modelId: field(formData, "modelId"),
    enabled: formData.get("enabled") === "on",
    maxInputTokens: field(formData, "maxInputTokens"),
    maxOutputTokens: field(formData, "maxOutputTokens"),
    timeoutMs: field(formData, "timeoutMs"),
    maxRunCostUsd: field(formData, "maxRunCostUsd"),
    dailyBudgetUsd: field(formData, "dailyBudgetUsd"),
    monthlyBudgetUsd: field(formData, "monthlyBudgetUsd"),
    pricingInput: field(formData, "pricingInput"),
    pricingCachedInput: field(formData, "pricingCachedInput"),
    pricingOutput: field(formData, "pricingOutput"),
    pricingWebSearchMicrosPerCall: field(formData, "pricingWebSearchMicrosPerCall"),
    pricingEffectiveOn: field(formData, "pricingEffectiveOn"),
    pricingSourceUrl: field(formData, "pricingSourceUrl"),
  });
  if (!parsed.success) return actionError("Check the provider, model, budget, limits, and complete pricing details.");

  try {
    assertModelCapability(parsed.data.provider, parsed.data.modelId, "structured_output");
    assertModelCapability(parsed.data.provider, parsed.data.modelId, "streaming");
    if ((parsed.data.agentKey === "research" || parsed.data.agentKey === "lead_discovery") && parsed.data.enabled) assertModelCapability(parsed.data.provider, parsed.data.modelId, "web_search");
  } catch {
    return actionError("Choose a listed model that supports structured output and streaming.");
  }

  if (parsed.data.enabled) {
    const env = getAiEnv();
    const hasKey = parsed.data.provider === "openai" ? env.openAiApiKey : env.geminiApiKey;
    if (!hasKey) return actionError("Add this provider key to the server environment before enabling this configuration.");
  }

  const context = await ownerContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("ai_agent_configs").upsert({
    owner_id: context.user.id,
    agent_key: parsed.data.agentKey,
    provider: parsed.data.provider,
    model_id: parsed.data.modelId,
    enabled: parsed.data.enabled,
    max_input_tokens: parsed.data.maxInputTokens,
    max_output_tokens: parsed.data.maxOutputTokens,
    timeout_ms: parsed.data.timeoutMs,
    max_run_cost_usd: parsed.data.maxRunCostUsd,
    daily_budget_usd: parsed.data.dailyBudgetUsd,
    monthly_budget_usd: parsed.data.monthlyBudgetUsd,
    capability_verified_at: new Date().toISOString(),
    capability_source: capabilitySource(parsed.data.provider),
    pricing_input_micros_per_million: parsed.data.pricingInput,
    pricing_cached_input_micros_per_million: parsed.data.pricingCachedInput,
    pricing_output_micros_per_million: parsed.data.pricingOutput,
    pricing_web_search_micros_per_call: parsed.data.pricingWebSearchMicrosPerCall,
    pricing_effective_on: parsed.data.pricingEffectiveOn,
    pricing_source_url: parsed.data.pricingSourceUrl,
  }, { onConflict: "owner_id,agent_key" });
  if (error) return actionError("Could not save this configuration. Check the values and try again.");
  revalidatePath("/settings");
  return { error: null, success: "AI configuration saved." };
}

export async function saveOwnerBudgetAction(_previous: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const parsed = ownerBudgetFormSchema.safeParse({
    dailyBudgetUsd: field(formData, "dailyBudgetUsd"),
    monthlyBudgetUsd: field(formData, "monthlyBudgetUsd"),
  });
  if (!parsed.success) return actionError("Enter positive daily and monthly limits, or leave a limit blank.");
  if (parsed.data.dailyBudgetUsd === null && parsed.data.monthlyBudgetUsd === null) {
    return actionError("Set at least one owner spend limit.");
  }
  const context = await ownerContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("ai_owner_budgets").upsert({
    owner_id: context.user.id,
    daily_budget_usd: parsed.data.dailyBudgetUsd,
    monthly_budget_usd: parsed.data.monthlyBudgetUsd,
  }, { onConflict: "owner_id" });
  if (error) return actionError("Could not save these spend limits. Check the values and try again.");
  revalidatePath("/settings");
  return { error: null, success: "Owner spend limits saved." };
}

export async function saveWorkspaceProfileAction(_previous: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const parsed = workspaceProfileSchema.safeParse({
    fullName: field(formData, "fullName"),
    currencyCode: field(formData, "currencyCode"),
    timezone: field(formData, "timezone"),
  });
  if (!parsed.success) return actionError("Check the display name, default currency, and timezone.");
  const context = await ownerContext();
  if (!context) return actionError("Your session ended. Sign in again to continue.");

  const { data, error } = await context.supabase.from("profiles").update({
    full_name: parsed.data.fullName,
    currency_code: parsed.data.currencyCode,
    timezone: parsed.data.timezone,
  }).eq("id", context.user.id).select("id").maybeSingle();
  if (error || !data) return actionError("Could not save workspace profile settings. Check the values and try again.");
  revalidatePath("/settings");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
  revalidatePath("/business-analytics");
  return { error: null, success: "Workspace profile settings saved." };
}
