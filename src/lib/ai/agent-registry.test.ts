import { describe, expect, it } from "vitest";
import { agentRegistry, validateAgentInput } from "./agent-registry";
import { evaluateToolPolicy } from "./tool-policy";

describe("fixed AI agent registry", () => {
  it("defines only the four fixed slots and grants public search only to read-only research agents", () => {
    expect(Object.keys(agentRegistry).sort()).toEqual(["assistant", "lead_discovery", "planning", "research"]);
    expect(Object.values(agentRegistry).every((agent) => agent.version === 1)).toBe(true);
    expect(agentRegistry.research.toolKeys).toEqual(["web.public_search"]);
    expect(agentRegistry.lead_discovery.toolKeys).toEqual(["web.public_search"]);
    expect(agentRegistry.lead_discovery.approvalClass).toBe("owner_required");
    expect(Object.entries(agentRegistry).filter(([key]) => key !== "research" && key !== "lead_discovery").every(([, agent]) => agent.toolKeys.length === 0)).toBe(true);
  });

  it("validates version 1 inputs strictly", () => {
    expect(validateAgentInput("research", { question: "Summarize", geography: "", industry: "", service: "", timeWindow: "", allowedDomains: [] }).success).toBe(true);
    expect(validateAgentInput("research", { question: "", admin: true }).success).toBe(false);
    expect(validateAgentInput("planning", { goal: "Plan delivery", context: "", admin: true }).success).toBe(false);
    expect(agentRegistry.planning.approvalClass).toBe("owner_required");
    expect(agentRegistry.planning.dataScopes).toEqual(["projects.selected.minimized"]);
    expect(validateAgentInput("lead_discovery", { industry: "Health", geography: "Pakistan", services: ["automation"], excludedCompanies: [] }).success).toBe(true);
  });

  it("denies unknown agents, unknown tools, and all tools absent from the registry", () => {
    expect(evaluateToolPolicy({ agentKey: "custom", toolKey: "crm.lead.read", isMutation: false, ownerApproved: true }).reason).toBe("unknown_agent");
    expect(evaluateToolPolicy({ agentKey: "assistant", toolKey: "shell.exec", isMutation: false, ownerApproved: true }).reason).toBe("unknown_tool");
    expect(evaluateToolPolicy({ agentKey: "assistant", toolKey: "crm.lead.read", isMutation: false, ownerApproved: true }).reason).toBe("tool_not_registered");
  });

  it("requires owner approval for mutation requests", () => {
    expect(evaluateToolPolicy({ agentKey: "assistant", toolKey: "business.write", isMutation: true, ownerApproved: false }).reason).toBe("owner_approval_required");
    expect(evaluateToolPolicy({ agentKey: "assistant", toolKey: "business.write", isMutation: true, ownerApproved: true }).reason).toBe("tool_not_registered");
  });
});
