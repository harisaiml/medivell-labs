import { createHash } from "node:crypto";

export type AiConfigSnapshot = {
  provider: string; model_id: string; max_run_cost_usd: number; max_input_tokens: number; max_output_tokens: number; timeout_ms: number;
  pricing_input_micros_per_million: number | null; pricing_cached_input_micros_per_million: number | null;
  pricing_output_micros_per_million: number | null; pricing_effective_on: string | null; pricing_source_url: string | null;
};

export function aiConfigDigest(config: AiConfigSnapshot) {
  return createHash("sha256").update(JSON.stringify({
    provider: config.provider, model: config.model_id, maxRunCostUsd: config.max_run_cost_usd,
    maxInputTokens: config.max_input_tokens, maxOutputTokens: config.max_output_tokens, timeoutMs: config.timeout_ms,
    inputPrice: config.pricing_input_micros_per_million, cachedInputPrice: config.pricing_cached_input_micros_per_million,
    outputPrice: config.pricing_output_micros_per_million, pricingEffectiveOn: config.pricing_effective_on, pricingSourceUrl: config.pricing_source_url,
  })).digest("hex");
}
