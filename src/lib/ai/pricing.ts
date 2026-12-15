import { z } from "zod";

export const pricingSchema = z.object({
  model: z.string().min(1).max(120),
  effectiveOn: z.iso.date(),
  sourceUrl: z.url().refine((value) => value.startsWith("https://"), "Pricing source must use HTTPS."),
  inputMicrosPerMillion: z.number().int().min(0).max(1_000_000_000),
  cachedInputMicrosPerMillion: z.number().int().min(0).max(1_000_000_000).optional(),
  outputMicrosPerMillion: z.number().int().min(0).max(1_000_000_000),
}).strict();

export type AiPrice = z.infer<typeof pricingSchema>;

export function estimateCostMicros(usage: { inputTokens: number | null; cachedInputTokens: number | null; outputTokens: number | null }, price: AiPrice) {
  const input = Math.max(0, (usage.inputTokens ?? 0) - (usage.cachedInputTokens ?? 0));
  const cached = Math.min(usage.inputTokens ?? 0, usage.cachedInputTokens ?? 0);
  const output = Math.max(0, usage.outputTokens ?? 0);
  const cachedRate = price.cachedInputMicrosPerMillion ?? price.inputMicrosPerMillion;
  return Math.ceil((input * price.inputMicrosPerMillion + cached * cachedRate + output * price.outputMicrosPerMillion) / 1_000_000);
}
