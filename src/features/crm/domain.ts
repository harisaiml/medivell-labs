import { z } from "zod";

export const leadStatuses = ["new", "working", "qualified", "converted", "disqualified"] as const;
export const dealStages = ["new_lead", "qualified", "contacted", "interested", "meeting_booked", "proposal_sent", "negotiation", "won", "lost"] as const;
export const activityKinds = ["call", "email", "meeting", "note"] as const;
export const currencies = ["PKR", "USD", "GBP", "AUD", "CAD"] as const;

const optionalText = (max: number) => z.string().trim().max(max).default("").transform((value) => value || null);
const optionalUrl = z.string().trim().max(500).default("").refine((value) => {
  if (!value) return true;
  try { return ["http:", "https:"].includes(new URL(value).protocol); }
  catch { return false; }
}, "Enter a valid https:// URL").transform((value) => value || null);
const optionalEmail = z.string().trim().max(254).default("").refine((value) => !value || z.email().safeParse(value).success, "Enter a valid email address").transform((value) => value ? value.toLowerCase() : null);

export const leadFormSchema = z.object({
  companyName: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: optionalEmail,
  contactPhone: optionalText(40),
  website: optionalUrl,
  linkedinUrl: optionalUrl,
  instagramUrl: optionalUrl,
  otherSocialUrl: optionalUrl,
  country: optionalText(100),
  location: optionalText(160),
  industry: optionalText(120),
  leadSource: optionalText(100),
  servicesRequired: z.string().trim().max(1000).default("").transform((value) => [...new Set(value.split(",").map((service) => service.trim()).filter(Boolean))]),
  leadStatus: z.enum(leadStatuses),
  notes: optionalText(5000),
});
export const updateLeadFormSchema = leadFormSchema.extend({ leadId: z.uuid() });

export const dealFormSchema = z.object({
  leadId: z.uuid(),
  title: z.string().trim().min(2).max(160),
  amount: z.coerce.number().finite().nonnegative().max(999999999999),
  currencyCode: z.enum(currencies),
  expectedCloseDate: z.string().date().or(z.literal("")).transform((value) => value || null),
});

export const dealStageSchema = z.object({ dealId: z.uuid(), stage: z.enum(dealStages) });
export const leadStatusSchema = z.object({ leadId: z.uuid(), leadStatus: z.enum(leadStatuses) });
export const activityFormSchema = z.object({
  leadId: z.uuid(),
  kind: z.enum(activityKinds),
  summary: z.string().trim().min(2).max(1500),
});
export const followUpFormSchema = z.object({
  leadId: z.uuid(),
  dueAt: z.iso.datetime(),
  note: z.string().trim().min(2).max(1000),
});
export const followUpIdSchema = z.object({ followUpId: z.uuid() });

export type LeadStatus = (typeof leadStatuses)[number];
export type DealStage = (typeof dealStages)[number];
export type ActivityKind = (typeof activityKinds)[number];
export type CurrencyCode = (typeof currencies)[number];

export const leadStatusLabels: Record<LeadStatus, string> = {
  new: "New",
  working: "Working",
  qualified: "Qualified",
  converted: "Converted",
  disqualified: "Disqualified",
};

export const dealStageLabels: Record<DealStage, string> = {
  new_lead: "New lead",
  qualified: "Qualified",
  contacted: "Contacted",
  interested: "Interested",
  meeting_booked: "Meeting booked",
  proposal_sent: "Proposal sent",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export function serializeCsv(rows: string[][]): string {
  return rows.map((row) => row.map((value) => {
    const safeValue = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${safeValue.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
}
