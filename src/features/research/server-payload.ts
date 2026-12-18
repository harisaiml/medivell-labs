import "server-only";
import { z } from "zod";
import { assertModelCapability } from "@/lib/ai/capabilities";
import { createClient } from "@/lib/supabase/server";
import { researchInputText, researchRequestSchema, researchReviewDigest, researchSettingsDigest, researchSystemPrompt } from "./domain";

export async function prepareResearchPayload(value: unknown) {
  const parsed = researchRequestSchema.safeParse(value);
  if (!parsed.success) return { data: null, error: "Check the question, optional scope, and domain list." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { data: null, error: "Sign in to review a research request." };
  const { data: config, error } = await supabase.from("ai_agent_configs").select("provider,model_id,max_run_cost_usd,max_input_tokens,max_output_tokens,timeout_ms,pricing_input_micros_per_million,pricing_cached_input_micros_per_million,pricing_output_micros_per_million,pricing_web_search_micros_per_call,pricing_effective_on,pricing_source_url,enabled").eq("owner_id", user.id).eq("agent_key", "research").maybeSingle();
  if (error || !config?.enabled || config.provider !== "openai" || config.pricing_web_search_micros_per_call === null) return { data: null, error: "Enable OpenAI Research and save its web search price in AI settings first." };
  try { assertModelCapability("openai", config.model_id, "web_search"); }
  catch { return { data: null, error: "Choose a verified web-search model in AI settings first." }; }
  const request = { question: parsed.data.question, geography: parsed.data.geography, industry: parsed.data.industry, service: parsed.data.service, timeWindow: parsed.data.timeWindow, allowedDomains: parsed.data.allowedDomains };
  const input = researchInputText(request);
  const system = researchSystemPrompt();
  const review = { input, system, provider: config.provider, model: config.model_id, searchCallCap: 3, searchPriceMicros: config.pricing_web_search_micros_per_call };
  const settings = { provider: config.provider, model: config.model_id, maxRunCostUsd: config.max_run_cost_usd, maxInputTokens: config.max_input_tokens, maxOutputTokens: config.max_output_tokens, timeoutMs: config.timeout_ms, inputPrice: config.pricing_input_micros_per_million, cachedInputPrice: config.pricing_cached_input_micros_per_million, outputPrice: config.pricing_output_micros_per_million, searchPrice: config.pricing_web_search_micros_per_call, pricingEffectiveOn: config.pricing_effective_on, pricingSourceUrl: config.pricing_source_url };
  return { data: { ...request, idempotencyKey: parsed.data.idempotencyKey, input, system, provider: config.provider, model: config.model_id, maxRunCostUsd: config.max_run_cost_usd, maxInputTokens: config.max_input_tokens, maxOutputTokens: config.max_output_tokens, searchPriceMicros: config.pricing_web_search_micros_per_call, searchCallCap: 3, settingsDigest: researchSettingsDigest(settings), digest: researchReviewDigest(review) }, error: null };
}

export const researchConfirmationSchema = z.object({ reviewDigest: z.string().regex(/^[a-f0-9]{64}$/), reviewConfirmed: z.literal("true") }).strict();
