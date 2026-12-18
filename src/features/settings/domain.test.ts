import { describe, expect, it } from "vitest";
import { aiConfigFormSchema, ownerBudgetFormSchema, workspaceProfileSchema } from "./domain";

const valid = {
  agentKey: "assistant",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  enabled: true,
  maxInputTokens: "12000",
  maxOutputTokens: "2000",
  timeoutMs: "30000",
  maxRunCostUsd: "1.25",
  dailyBudgetUsd: "10.00",
  monthlyBudgetUsd: "100.00",
  pricingInput: "0.400000",
  pricingCachedInput: "0.100000",
  pricingOutput: "2.000000",
  pricingWebSearchMicrosPerCall: "",
  pricingEffectiveOn: "2026-12-15",
  pricingSourceUrl: "https://platform.openai.com/docs/pricing",
};

describe("AI settings validation", () => {
  it("converts USD per-million prices into exact integer micros", () => {
    const parsed = aiConfigFormSchema.parse(valid);
    expect(parsed.pricingInput).toBe(400_000);
    expect(parsed.pricingCachedInput).toBe(100_000);
    expect(parsed.pricingOutput).toBe(2_000_000);
  });

  it("requires complete pricing before enabling a configuration", () => {
    expect(aiConfigFormSchema.safeParse({ ...valid, pricingSourceUrl: "" }).success).toBe(false);
    expect(aiConfigFormSchema.safeParse({ ...valid, pricingSourceUrl: "http://example.com" }).success).toBe(false);
  });

  it("requires OpenAI and per-call pricing to enable public search agents", () => {
    expect(aiConfigFormSchema.safeParse({ ...valid, agentKey: "research" }).success).toBe(false);
    expect(aiConfigFormSchema.safeParse({ ...valid, agentKey: "research", pricingWebSearchMicrosPerCall: "0.01" }).success).toBe(true);
    expect(aiConfigFormSchema.safeParse({ ...valid, agentKey: "research", provider: "gemini", pricingWebSearchMicrosPerCall: "0.01" }).success).toBe(false);
    expect(aiConfigFormSchema.safeParse({ ...valid, agentKey: "lead_discovery" }).success).toBe(false);
    expect(aiConfigFormSchema.safeParse({ ...valid, agentKey: "lead_discovery", pricingWebSearchMicrosPerCall: "0.01" }).success).toBe(true);
  });

  it("accepts empty optional slot budgets and validates explicit owner limits", () => {
    expect(aiConfigFormSchema.parse({ ...valid, dailyBudgetUsd: "", monthlyBudgetUsd: "" }).dailyBudgetUsd).toBeNull();
    expect(ownerBudgetFormSchema.parse({ dailyBudgetUsd: "50", monthlyBudgetUsd: "500.25" })).toEqual({ dailyBudgetUsd: 50, monthlyBudgetUsd: 500.25 });
    expect(ownerBudgetFormSchema.safeParse({ dailyBudgetUsd: "-1", monthlyBudgetUsd: "" }).success).toBe(false);
  });
});

describe("workspace profile validation", () => {
  it("trims the owner name and accepts supported preferences", () => {
    expect(workspaceProfileSchema.parse({ fullName: "  Haris  ", currencyCode: "PKR", timezone: "Asia/Karachi" })).toEqual({
      fullName: "Haris", currencyCode: "PKR", timezone: "Asia/Karachi",
    });
  });

  it("stores a blank display name as null and rejects invalid preferences", () => {
    expect(workspaceProfileSchema.parse({ fullName: " ", currencyCode: "USD", timezone: "UTC" }).fullName).toBeNull();
    expect(workspaceProfileSchema.safeParse({ fullName: "x".repeat(121), currencyCode: "EUR", timezone: "UTC" }).success).toBe(false);
    expect(workspaceProfileSchema.safeParse({ fullName: "Haris", currencyCode: "USD", timezone: "Mars/Olympus" }).success).toBe(false);
  });
});
