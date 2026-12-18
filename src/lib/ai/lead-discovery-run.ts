import "server-only";
import { z } from "zod";
import { leadDiscoverySettingsDigest } from "@/features/lead-discovery/domain";
import { completeOpenAiLeadDiscovery } from "./providers/openai";
import { assertModelCapability } from "./capabilities";
import { AiGatewayError, type AiUsage } from "./types";
import { pricingSchema } from "./pricing";
import { maxResearchSearchCalls, researchActualCostEstimateMicros, researchWorstCaseCostMicros } from "./research-cost";
import { createClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  idempotencyKey: z.uuid(),
  system: z.string().min(1).max(12000),
  input: z.string().min(1).max(20000),
  settingsDigest: z.string().regex(/^[a-f0-9]{64}$/),
  allowedDomains: z.array(z.string().min(1).max(253)).max(10),
  expectedProvider: z.literal("openai"),
  expectedModel: z.string().min(1).max(120),
}).strict();

export async function runConfiguredLeadDiscovery(request: z.infer<typeof requestSchema>) {
  const parsed = requestSchema.parse(request);
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new AiGatewayError("configuration", "An authenticated owner session is required.");
  const { data, error: runError } = await supabase.rpc("start_ai_run", { p_agent_key: "lead_discovery", p_idempotency_key: parsed.idempotencyKey });
  const run = data?.[0];
  if (runError || !run) throw new AiGatewayError("configuration", "Enable and configure the OpenAI Lead Discovery task before running it.");
  const fail = async (code: string) => { await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: code }); };
  if (run.provider !== parsed.expectedProvider || run.provider !== "openai" || run.model_id !== parsed.expectedModel) {
    await fail("configuration");
    throw new AiGatewayError("configuration", "AI settings changed after review. Review the request again before running it.");
  }
  const settings = { provider: run.provider, model: run.model_id, maxRunCostUsd: run.max_run_cost_usd, maxInputTokens: run.max_input_tokens, maxOutputTokens: run.max_output_tokens, timeoutMs: run.timeout_ms, inputPrice: run.pricing_input_micros_per_million, cachedInputPrice: run.pricing_cached_input_micros_per_million, outputPrice: run.pricing_output_micros_per_million, searchPrice: run.pricing_web_search_micros_per_call, pricingEffectiveOn: run.pricing_effective_on, pricingSourceUrl: run.pricing_source_url };
  if (leadDiscoverySettingsDigest(settings) !== parsed.settingsDigest) {
    await fail("configuration");
    throw new AiGatewayError("configuration", "AI settings changed after review. Review the request again before running it.");
  }
  try { assertModelCapability("openai", run.model_id, "web_search"); }
  catch { await fail("configuration"); throw new AiGatewayError("configuration", "The configured model is not verified for web search."); }
  const searchPrice = run.pricing_web_search_micros_per_call;
  let pricing;
  try {
    if (searchPrice === null || searchPrice === undefined) throw new Error("missing search price");
    pricing = pricingSchema.parse({ model: run.model_id, inputMicrosPerMillion: run.pricing_input_micros_per_million, cachedInputMicrosPerMillion: run.pricing_cached_input_micros_per_million ?? undefined, outputMicrosPerMillion: run.pricing_output_micros_per_million, effectiveOn: run.pricing_effective_on, sourceUrl: run.pricing_source_url });
  } catch {
    await fail("configuration");
    throw new AiGatewayError("configuration", "Save current model and web search pricing before running.");
  }
  if (parsed.system.length + parsed.input.length > run.max_input_tokens * 4) {
    await fail("invalid_request");
    throw new AiGatewayError("invalid_request", "The discovery request exceeds the configured input limit.");
  }
  const worstCaseMicros = researchWorstCaseCostMicros({ maxInputTokens: run.max_input_tokens, maxOutputTokens: run.max_output_tokens, searchPriceMicrosPerCall: searchPrice, pricing });
  if (worstCaseMicros > run.max_run_cost_usd * 1_000_000) {
    await fail("quota");
    throw new AiGatewayError("quota", "Raise the Lead Discovery per-run cap or lower its token limits and prices before running.");
  }
  const { data: reservationId, error: reserveError } = await supabase.rpc("reserve_ai_budget", { p_run_id: run.run_id, p_reserved_usd: run.max_run_cost_usd });
  if (reserveError || !reservationId) {
    await fail("quota");
    throw new AiGatewayError("quota", "The discovery request exceeds a configured AI spend limit.");
  }
  let settled = false;
  try {
    const result = await completeOpenAiLeadDiscovery({ model: run.model_id, system: parsed.system, input: parsed.input, maxOutputTokens: run.max_output_tokens, timeoutMs: run.timeout_ms, allowedDomains: parsed.allowedDomains });
    const usage: AiUsage = result.usage;
    const actualEstimateMicros = researchActualCostEstimateMicros({ usage, searchCalls: result.value.searchCalls, searchPriceMicrosPerCall: searchPrice, maxInputTokens: run.max_input_tokens, maxOutputTokens: run.max_output_tokens, pricing });
    const cappedCostMicros = Math.min(actualEstimateMicros, run.max_run_cost_usd * 1_000_000);
    const { error: settleError } = await supabase.rpc("settle_ai_budget", {
      p_reservation_id: reservationId, p_provider: "openai", p_model_id: result.model, p_attempt: 1,
      p_provider_request_id: result.requestId, p_input_tokens: usage.inputTokens, p_output_tokens: usage.outputTokens,
      p_cached_input_tokens: usage.cachedInputTokens, p_reasoning_tokens: usage.reasoningTokens,
      p_cost_usd: cappedCostMicros / 1_000_000,
      p_pricing_snapshot: { ...pricing, webSearchMicrosPerCall: searchPrice, webSearchCalls: result.value.searchCalls, webSearchCallLimit: maxResearchSearchCalls, version: 1 },
      p_cost_is_estimate: true,
    });
    if (settleError) throw new AiGatewayError("provider", "Discovery completed but usage could not be recorded.");
    settled = true;
    const { error: finishError } = await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "succeeded" });
    if (finishError) throw new AiGatewayError("provider", "Discovery completed but its run status could not be recorded.");
    const { data: runRow } = await supabase.from("ai_agent_runs").select("id").eq("owner_id", auth.user.id).eq("agent_key", "lead_discovery").eq("idempotency_key", parsed.idempotencyKey).maybeSingle();
    if (!runRow) throw new AiGatewayError("provider", "Discovery completed but its private run record could not be found.");
    return { ...result.value, runId: runRow.id, estimatedCostUsd: cappedCostMicros / 1_000_000 };
  } catch (error) {
    if (!settled) {
      await supabase.rpc("release_ai_budget", { p_reservation_id: reservationId });
      await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: error instanceof AiGatewayError ? error.code : "provider" });
    }
    throw error;
  }
}
