import { agentRegistry, type AiToolKey } from "./agent-registry";
import type { AiAgentKey } from "./types";

export type ToolPolicyRequest = { agentKey: string; toolKey: string; isMutation: boolean; ownerApproved: boolean };
export type ToolPolicyDecision = { allowed: boolean; reason: "allowed" | "unknown_agent" | "unknown_tool" | "tool_not_registered" | "owner_approval_required" };

export function evaluateToolPolicy(request: ToolPolicyRequest): ToolPolicyDecision {
  if (!Object.hasOwn(agentRegistry, request.agentKey)) return { allowed: false, reason: "unknown_agent" };
  if (!isToolKey(request.toolKey)) return { allowed: false, reason: "unknown_tool" };
  if (request.isMutation && !request.ownerApproved) return { allowed: false, reason: "owner_approval_required" };
  const agent = agentRegistry[request.agentKey as AiAgentKey];
  if (!agent.toolKeys.includes(request.toolKey)) return { allowed: false, reason: "tool_not_registered" };
  return { allowed: true, reason: "allowed" };
}

function isToolKey(value: string): value is AiToolKey {
  return value === "crm.lead.read" || value === "projects.read" || value === "finance.read" || value === "business.write";
}
