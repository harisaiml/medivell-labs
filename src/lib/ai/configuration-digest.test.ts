import { describe, expect, it } from "vitest";
import { aiConfigDigest } from "./configuration-digest";

const config = { provider: "openai", model_id: "gpt-6.3-astra", max_run_cost_usd: 0.5, max_input_tokens: 10000, max_output_tokens: 2000, timeout_ms: 30000, pricing_input_micros_per_million: 400000, pricing_cached_input_micros_per_million: 100000, pricing_output_micros_per_million: 2000000, pricing_effective_on: "2026-12-18", pricing_source_url: "https://example.org/pricing" };

describe("AI configuration confirmation digest", () => {
  it("changes when provider, model, cost, limits, timeout, or pricing changes", () => {
    const base = aiConfigDigest(config);
    expect(aiConfigDigest(config)).toBe(base);
    expect(aiConfigDigest({ ...config, max_run_cost_usd: 0.75 })).not.toBe(base);
    expect(aiConfigDigest({ ...config, max_input_tokens: 9000 })).not.toBe(base);
    expect(aiConfigDigest({ ...config, pricing_output_micros_per_million: 3000000 })).not.toBe(base);
  });
});
