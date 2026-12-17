import { z } from "zod";

export const assistantLeadRecordSchema = z.object({
  company_name: z.string().max(500), website: z.string().max(2000).nullable(), industry: z.string().max(500).nullable(),
  country: z.string().max(500).nullable(), lead_source: z.string().max(500).nullable(), services_required: z.array(z.string().max(500)).max(100),
  status: z.enum(["new", "working", "qualified", "converted", "disqualified"]),
}).strict();
export type AssistantLeadRecord = z.infer<typeof assistantLeadRecordSchema>;

export const assistantProjectRecordSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["planning", "active", "on_hold", "completed", "cancelled"]),
  starts_on: z.iso.date().nullable(),
  due_on: z.iso.date().nullable(),
}).strict();
export type AssistantProjectRecord = z.infer<typeof assistantProjectRecordSchema>;

const field = (value: string | null, maximum: number) => value?.trim().slice(0, maximum) || null;

export function buildAssistantContext(ownerContext: string, records: AssistantLeadRecord[], projects: AssistantProjectRecord[] = []) {
  const crmLeads = records.map((record) => ({
    company: field(record.company_name, 160),
    website: field(record.website, 240),
    industry: field(record.industry, 100),
    country: field(record.country, 80),
    leadSource: field(record.lead_source, 80),
    requestedServices: record.services_required.slice(0, 8).map((service) => service.trim().slice(0, 80)).filter(Boolean),
    status: record.status,
  }));
  const selectedProjects = projects.map((project, index) => ({
    project: `Selected project ${index + 1}`,
    status: project.status,
    startsOn: project.starts_on,
    dueOn: project.due_on,
  }));
  if (!records.length && !projects.length) return ownerContext;
  const context = JSON.stringify({ ownerProvidedContext: ownerContext, selectedCrmLeads: crmLeads, selectedProjects });
  if (context.length > 8000) return null;
  return context;
}
