import { z } from "zod";
import type { AiAgentKey } from "./types";

const nonEmptyText = z.string().trim().min(1).max(4000);
const researchInput = z.object({ question: nonEmptyText, geography: z.string().trim().max(120).default(""), industry: z.string().trim().max(120).default(""), service: z.string().trim().max(120).default(""), timeWindow: z.string().trim().max(80).default(""), allowedDomains: z.array(z.string().trim().min(1).max(253)).max(10).default([]) }).strict();
const planningInput = z.object({ goal: z.string().trim().min(1).max(3000), context: z.string().trim().max(4000).default("") }).strict();
const leadDiscoveryInput = z.object({ industry: z.string().trim().min(2).max(120), geography: z.string().trim().min(2).max(120), services: z.array(z.string().trim().min(2).max(100)).max(8), excludedCompanies: z.array(z.string().trim().min(2).max(160)).max(20) }).strict();
const assistantInput = z.object({ question: nonEmptyText, context: z.string().max(8000).default("") }).strict();

export type AiToolKey = "crm.lead.read" | "projects.read" | "finance.read" | "business.write" | "web.public_search";
export type AiApprovalClass = "none" | "owner_required";
export type AgentDefinition = {
  key: AiAgentKey;
  version: 1;
  inputSchema: z.ZodType;
  dataScopes: readonly string[];
  toolKeys: readonly AiToolKey[];
  approvalClass: AiApprovalClass;
};

export const agentRegistry: Record<AiAgentKey, AgentDefinition> = {
  research: { key: "research", version: 1, inputSchema: researchInput, dataScopes: [], toolKeys: ["web.public_search"], approvalClass: "none" },
  planning: { key: "planning", version: 1, inputSchema: planningInput, dataScopes: ["projects.selected.minimized"], toolKeys: [], approvalClass: "owner_required" },
  lead_discovery: { key: "lead_discovery", version: 1, inputSchema: leadDiscoveryInput, dataScopes: [], toolKeys: ["web.public_search"], approvalClass: "owner_required" },
  assistant: { key: "assistant", version: 1, inputSchema: assistantInput, dataScopes: ["workspace.read", "crm.lead.selected.safe_fields", "projects.selected.status_dates_anonymized"], toolKeys: [], approvalClass: "none" },
} satisfies Record<AiAgentKey, AgentDefinition>;

export function validateAgentInput(agentKey: AiAgentKey, input: unknown) {
  return agentRegistry[agentKey].inputSchema.safeParse(input);
}
