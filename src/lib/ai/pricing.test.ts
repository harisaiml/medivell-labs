import { describe, expect, it } from "vitest";
import { estimateCostMicros, pricingSchema } from "./pricing";

const price = pricingSchema.parse({
  model: "gpt-6.3-astra",
  effectiveOn: "2026-12-15",
  sourceUrl: "https://example.com/pricing",
  inputMicrosPerMillion: 1_000_000,
  cachedInputMicrosPerMillion: 500_000,
  outputMicrosPerMillion: 2_000_000,
});

describe("AI usage pricing", () => {
  it("calculates cached and uncached token cost in integer micros", () => {
    expect(estimateCostMicros({ inputTokens: 100, cachedInputTokens: 20, outputTokens: 25 }, price)).toBe(140);
  });

  it("rounds partial microdollar usage up and rejects non-HTTPS sources", () => {
    expect(estimateCostMicros({ inputTokens: 1, cachedInputTokens: null, outputTokens: null }, price)).toBe(1);
    expect(pricingSchema.safeParse({ ...price, sourceUrl: "http://example.com" }).success).toBe(false);
  });
});
