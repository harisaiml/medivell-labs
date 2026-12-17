import { z } from "zod";
import type { AiAgentKey } from "./types";

const nonEmptyText = z.string().trim().min(1).max(4000);
const researchInput = z.object({ question: nonEmptyText, sourceIds: z.array(z.string().uuid()).max(20).default([]) }).strict();
const planningInput = z.object({ goal: nonEmptyText, context: z.string().max(8000).default("") }).strict();
const leadDiscoveryInput = z.object({ industry: z.string().trim().min(1).max(120), geography: z.string().trim().min(1).max(120) }).strict();
const assistantInput = z.object({ question: nonEmptyText, context: z.string().max(8000).default("") }).strict();

export type AiToolKey = "crm.lead.read" | "projects.read" | "finance.read" | "business.write";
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
  research: { key: "research", version: 1, inputSchema: researchInput, dataScopes: ["workspace.read"], toolKeys: [], approvalClass: "none" },
  planning: { key: "planning", version: 1, inputSchema: planningInput, dataScopes: ["workspace.read"], toolKeys: [], approvalClass: "none" },
  lead_discovery: { key: "lead_discovery", version: 1, inputSchema: leadDiscoveryInput, dataScopes: [], toolKeys: [], approvalClass: "none" },
  assistant: { key: "assistant", version: 1, inputSchema: assistantInput, dataScopes: ["workspace.read", "crm.lead.selected.safe_fields", "projects.selected.status_dates_anonymized"], toolKeys: [], approvalClass: "none" },
} satisfies Record<AiAgentKey, AgentDefinition>;

export function validateAgentInput(agentKey: AiAgentKey, input: unknown) {
  return agentRegistry[agentKey].inputSchema.safeParse(input);
}
