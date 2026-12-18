import "server-only";
import { assertModelCapability } from "@/lib/ai/capabilities";
import { createClient } from "@/lib/supabase/server";
import { leadDiscoveryInputText, leadDiscoveryRequestSchema, leadDiscoveryReviewDigest, leadDiscoverySettingsDigest, leadDiscoverySystemPrompt } from "./domain";

export async function prepareLeadDiscoveryPayload(value: unknown) {
  const parsed = leadDiscoveryRequestSchema.safeParse(value);
  if (!parsed.success) return { data: null, error: "Enter valid discovery filters and acknowledge the public-search data notice." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { data: null, error: "Sign in to review a Lead Discovery request." };
  const { data: config, error } = await supabase.from("ai_agent_configs").select("provider,model_id,max_run_cost_usd,max_input_tokens,max_output_tokens,timeout_ms,pricing_input_micros_per_million,pricing_cached_input_micros_per_million,pricing_output_micros_per_million,pricing_web_search_micros_per_call,pricing_effective_on,pricing_source_url,enabled").eq("owner_id", user.id).eq("agent_key", "lead_discovery").maybeSingle();
  if (error || !config?.enabled || config.provider !== "openai" || config.pricing_web_search_micros_per_call === null) return { data: null, error: "Enable OpenAI Lead Discovery and save its web search price in AI settings first." };
  try { assertModelCapability("openai", config.model_id, "web_search"); assertModelCapability("openai", config.model_id, "structured_output"); }
  catch { return { data: null, error: "Choose a verified model with web search and structured output in AI settings first." }; }
  const filters = { industry: parsed.data.industry, geography: parsed.data.geography, services: parsed.data.services, excludedCompanies: parsed.data.excludedCompanies };
  const input = leadDiscoveryInputText(filters);
  const system = leadDiscoverySystemPrompt();
  const domains = parsed.data.allowedDomains;
  const searchCallCap = 3;
  const searchPriceMicros = config.pricing_web_search_micros_per_call;
  const review = { input, system, domains, provider: config.provider, model: config.model_id, searchCallCap, searchPriceMicros };
  const settings = { provider: config.provider, model: config.model_id, maxRunCostUsd: config.max_run_cost_usd, maxInputTokens: config.max_input_tokens, maxOutputTokens: config.max_output_tokens, timeoutMs: config.timeout_ms, inputPrice: config.pricing_input_micros_per_million, cachedInputPrice: config.pricing_cached_input_micros_per_million, outputPrice: config.pricing_output_micros_per_million, searchPrice: searchPriceMicros, pricingEffectiveOn: config.pricing_effective_on, pricingSourceUrl: config.pricing_source_url };
  return { data: { ...filters, allowedDomains: domains, idempotencyKey: parsed.data.idempotencyKey, input, system, provider: config.provider, model: config.model_id, maxRunCostUsd: config.max_run_cost_usd, maxInputTokens: config.max_input_tokens, maxOutputTokens: config.max_output_tokens, searchPriceMicros, searchCallCap, settingsDigest: leadDiscoverySettingsDigest(settings), digest: leadDiscoveryReviewDigest(review) }, error: null };
}
