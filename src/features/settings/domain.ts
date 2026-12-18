import { z } from "zod";

export const aiAgentKeys = ["research", "planning", "lead_discovery", "assistant"] as const;
export const aiProviders = ["openai", "gemini"] as const;
export const profileCurrencies = ["PKR", "USD", "GBP", "AUD", "CAD"] as const;
const optionalUsdLimit = z.string().trim().regex(/^(?:|\d{1,9}(?:\.\d{1,2})?)$/)
  .transform((value) => value === "" ? null : Number(value));
const usdPerMillionRateMicros = z.string().trim().regex(/^(?:|\d{1,4}(?:\.\d{1,6})?)$/)
  .transform((value) => {
    if (value === "") return null;
    const [whole, fraction = ""] = value.split(".");
    return Number(whole) * 1_000_000 + Number((fraction + "000000").slice(0, 6));
  });
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const optionalDate = z.union([z.literal(""), z.iso.date()]).transform((value) => value || null);

export const aiConfigFormSchema = z.object({
  agentKey: z.enum(aiAgentKeys),
  provider: z.enum(aiProviders),
  modelId: z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9._:-]+$/),
  enabled: z.boolean(),
  maxInputTokens: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(1_000_000)),
  maxOutputTokens: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(32_768)),
  timeoutMs: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1000).max(120_000)),
  maxRunCostUsd: z.string().trim().regex(/^\d{1,9}(?:\.\d{1,2})?$/).transform(Number).pipe(z.number().positive().max(1_000_000)),
  dailyBudgetUsd: optionalUsdLimit.pipe(z.number().positive().max(1_000_000).nullable()),
  monthlyBudgetUsd: optionalUsdLimit.pipe(z.number().positive().max(1_000_000).nullable()),
  pricingInput: usdPerMillionRateMicros.pipe(z.number().int().min(0).max(1_000_000_000).nullable()),
  pricingCachedInput: usdPerMillionRateMicros.pipe(z.number().int().min(0).max(1_000_000_000).nullable()),
  pricingOutput: usdPerMillionRateMicros.pipe(z.number().int().min(0).max(1_000_000_000).nullable()),
  pricingWebSearchMicrosPerCall: usdPerMillionRateMicros.pipe(z.number().int().min(0).max(1_000_000_000).nullable()),
  pricingEffectiveOn: optionalDate,
  pricingSourceUrl: optionalText(1000).pipe(z.url().refine((value) => value.startsWith("https://"), "Pricing source must use HTTPS.").nullable()),
}).superRefine((value, context) => {
  const suppliedRates = [value.pricingInput, value.pricingCachedInput, value.pricingOutput].some((rate) => rate !== null);
  const completePricing = value.pricingInput !== null && value.pricingOutput !== null
    && value.pricingEffectiveOn !== null && value.pricingSourceUrl !== null;
  if (suppliedRates && !completePricing) context.addIssue({ code: "custom", path: ["pricingInput"], message: "Enter input and output rates, effective date, and HTTPS source together." });
  if (value.enabled && !completePricing) context.addIssue({ code: "custom", path: ["enabled"], message: "Add complete pricing information before enabling this slot." });
  const usesWebSearch = value.agentKey === "research" || value.agentKey === "lead_discovery";
  if (usesWebSearch && value.enabled && (value.provider !== "openai" || value.pricingWebSearchMicrosPerCall === null)) context.addIssue({ code: "custom", path: ["pricingWebSearchMicrosPerCall"], message: "Public web search agents require OpenAI and a web search price per call." });
  if ((!usesWebSearch || value.provider !== "openai") && value.pricingWebSearchMicrosPerCall !== null) context.addIssue({ code: "custom", path: ["pricingWebSearchMicrosPerCall"], message: "Web search pricing is only valid for OpenAI Research or Lead Discovery." });
});

export const ownerBudgetFormSchema = z.object({
  dailyBudgetUsd: optionalUsdLimit.pipe(z.number().positive().max(1_000_000).nullable()),
  monthlyBudgetUsd: optionalUsdLimit.pipe(z.number().positive().max(1_000_000).nullable()),
});

function isValidTimezone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const workspaceProfileSchema = z.object({
  fullName: z.string().trim().max(120).transform((value) => value || null),
  currencyCode: z.enum(profileCurrencies),
  timezone: z.string().trim().min(1).max(100).refine(isValidTimezone, "Enter a valid IANA timezone, such as Asia/Karachi."),
});

export type AiConfigForm = z.infer<typeof aiConfigFormSchema>;
export type OwnerBudgetForm = z.infer<typeof ownerBudgetFormSchema>;
export type WorkspaceProfileForm = z.infer<typeof workspaceProfileSchema>;
