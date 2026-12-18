import { estimateCostMicros, type AiPrice } from "./pricing";

export const maxResearchSearchCalls = 3;

export function researchWorstCaseCostMicros(input: { maxInputTokens: number; maxOutputTokens: number; searchPriceMicrosPerCall: number; pricing: AiPrice }) {
  return estimateCostMicros({ inputTokens: input.maxInputTokens, outputTokens: input.maxOutputTokens, cachedInputTokens: null }, input.pricing)
    + input.searchPriceMicrosPerCall * maxResearchSearchCalls;
}

export function researchActualCostEstimateMicros(input: { usage: { inputTokens: number | null; outputTokens: number | null; cachedInputTokens: number | null }; searchCalls: number; searchPriceMicrosPerCall: number; maxInputTokens: number; maxOutputTokens: number; pricing: AiPrice }) {
  const tokensUnknown = input.usage.inputTokens === null || input.usage.outputTokens === null;
  const tokenEstimate = tokensUnknown
    ? estimateCostMicros({ inputTokens: input.maxInputTokens, outputTokens: input.maxOutputTokens, cachedInputTokens: null }, input.pricing)
    : estimateCostMicros(input.usage, input.pricing);
  return tokenEstimate + input.searchCalls * input.searchPriceMicrosPerCall;
}
