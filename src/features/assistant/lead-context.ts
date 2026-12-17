import { z } from "zod";

export const assistantLeadRecordSchema = z.object({
  company_name: z.string().max(500), website: z.string().max(2000).nullable(), industry: z.string().max(500).nullable(),
  country: z.string().max(500).nullable(), lead_source: z.string().max(500).nullable(), services_required: z.array(z.string().max(500)).max(100),
  status: z.enum(["new", "working", "qualified", "converted", "disqualified"]),
}).strict();
export type AssistantLeadRecord = z.infer<typeof assistantLeadRecordSchema>;

const field = (value: string | null, maximum: number) => value?.trim().slice(0, maximum) || null;

export function buildAssistantContext(ownerContext: string, records: AssistantLeadRecord[]) {
  const crmLeads = records.map((record) => ({
    company: field(record.company_name, 160),
    website: field(record.website, 240),
    industry: field(record.industry, 100),
    country: field(record.country, 80),
    leadSource: field(record.lead_source, 80),
    requestedServices: record.services_required.slice(0, 8).map((service) => service.trim().slice(0, 80)).filter(Boolean),
    status: record.status,
  }));
  const context = JSON.stringify({ ownerProvidedContext: ownerContext, selectedCrmLeads: crmLeads });
  if (context.length > 8000) return null;
  return context;
}
