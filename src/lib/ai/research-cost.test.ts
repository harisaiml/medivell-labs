import { describe, expect, it } from "vitest";
import { pricingSchema } from "./pricing";
import { researchActualCostEstimateMicros, researchWorstCaseCostMicros } from "./research-cost";

const pricing = pricingSchema.parse({ model: "gpt-6.3-astra", inputMicrosPerMillion: 1_000_000, cachedInputMicrosPerMillion: 500_000, outputMicrosPerMillion: 2_000_000, effectiveOn: "2026-12-18", sourceUrl: "https://example.org/pricing" });

describe("research cost estimates", () => {
  it("preflights the maximum configured tokens plus all three search calls", () => {
    expect(researchWorstCaseCostMicros({ maxInputTokens: 1000, maxOutputTokens: 500, searchPriceMicrosPerCall: 10_000, pricing })).toBe(2_000 + 30_000);
  });

  it("charges the reported search-call count with reported token usage", () => {
    expect(researchActualCostEstimateMicros({ usage: { inputTokens: 1000, outputTokens: 500, cachedInputTokens: 0 }, searchCalls: 2, searchPriceMicrosPerCall: 10_000, maxInputTokens: 1000, maxOutputTokens: 500, pricing })).toBe(1_000 + 1_000 + 20_000);
  });

  it("uses configured token ceilings if either reported token count is missing", () => {
    expect(researchActualCostEstimateMicros({ usage: { inputTokens: null, outputTokens: 2, cachedInputTokens: null }, searchCalls: 1, searchPriceMicrosPerCall: 10_000, maxInputTokens: 1000, maxOutputTokens: 500, pricing })).toBe(2_000 + 10_000);
  });
});
