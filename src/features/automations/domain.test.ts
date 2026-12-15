import { describe, expect, it } from "vitest";
import { parseN8nExecutions, parseN8nWorkflows } from "./domain";

describe("n8n response projection", () => {
  it("projects only workflow summary fields and validates list sizes", () => {
    expect(parseN8nWorkflows({ data: [{ id: "w1", name: "Lead intake", active: true, updatedAt: "2026-12-15T09:00:00.000Z", nodes: [{ parameters: { secret: "hidden" } }] }] })).toEqual([
      { id: "w1", name: "Lead intake", active: true, isArchived: false, updatedAt: "2026-12-15T09:00:00.000Z" },
    ]);
    expect(() => parseN8nWorkflows({ data: [{ id: "", name: "Bad" }] })).toThrow();
    expect(() => parseN8nWorkflows({ data: Array(251).fill({ id: "w", name: "Workflow" }) })).toThrow();
  });

  it("normalizes execution states and omits execution payload data", () => {
    expect(parseN8nExecutions({ data: [
      { id: 1, workflowId: "w1", status: "success", startedAt: "2026-12-15T09:00:00.000Z", data: { secret: "hidden" } },
      { id: 2, workflowId: "w2", status: "error", startedAt: null },
      { id: 3, workflowId: "w3", status: "running" },
      { id: 4, workflowId: "w4", finished: true },
    ] })).toEqual([
      { id: "1", workflowId: "w1", status: "Succeeded", startedAt: "2026-12-15T09:00:00.000Z" },
      { id: "2", workflowId: "w2", status: "Failed", startedAt: null },
      { id: "3", workflowId: "w3", status: "Running", startedAt: null },
      { id: "4", workflowId: "w4", status: "Succeeded", startedAt: null },
    ]);
  });
});
