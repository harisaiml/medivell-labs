import { z } from "zod";

export const clientStatuses = ["onboarding", "active", "paused", "completed"] as const;

export const convertWonDealSchema = z.object({ dealId: z.uuid() });
export const updateClientStatusSchema = z.object({
  clientId: z.uuid(),
  status: z.enum(clientStatuses),
});
export const toggleOnboardingItemSchema = z.object({
  clientId: z.uuid(),
  itemId: z.uuid(),
  completed: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export const clientStatusLabels: Record<(typeof clientStatuses)[number], string> = {
  onboarding: "Onboarding",
  active: "Active",
  paused: "Paused",
  completed: "Completed",
};

export function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
