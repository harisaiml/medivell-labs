import { describe, expect, it } from "vitest";
import { approvedTaskBatchSchema, planningInputText, planningOutputSchema, planningRequestSchema, serializeApprovedTaskBatch } from "./domain";

const request = { goal: "Improve project delivery", context: "Focus on the next six weeks.", projectId: "00000000-0000-4000-8000-000000000001", idempotencyKey: "00000000-0000-4000-8000-000000000002", providerNotice: "true" };
const output = {
  goal: "Improve project delivery", summary: "Reduce overdue work.", assumptions: ["The owner has six weeks."],
  outcomes: [{ measure: "Overdue tasks", target: "Reduce by 20%" }],
  phases: [{ title: "Audit", actions: "Review open tasks and blockers.", timing: "Week 1" }],
  tasks: [{ title: "Review blocked tasks", description: "Identify blockers.", priority: "high", dueOn: "2027-01-10" }],
  risks: [{ risk: "Missing task dates", mitigation: "Confirm dates in project review." }],
  kpis: [{ name: "Overdue tasks", definition: "Count of open tasks past due date.", target: "Reduce by 20%", reviewCadence: "Weekly" }],
};

describe("Planning Agent contracts", () => {
  it("bounds requests and requires provider notice", () => {
    expect(planningRequestSchema.safeParse(request).success).toBe(true);
    expect(planningRequestSchema.safeParse({ ...request, providerNotice: "false" }).success).toBe(false);
    expect(planningRequestSchema.safeParse({ ...request, admin: true }).success).toBe(false);
  });

  it("includes only the explicit goal, owner context, and minimized selected-project fields", () => {
    const text = planningInputText({ goal: request.goal, context: request.context, project: { name: "Project A", status: "active", startsOn: null, dueOn: null, milestones: [], tasks: [] } });
    expect(text).toContain("Project A");
    expect(text).not.toContain("client");
    expect(text).not.toContain("finance");
  });

  it("validates strict bounded planning output and task batches", () => {
    expect(planningOutputSchema.safeParse(output).success).toBe(true);
    expect(planningOutputSchema.safeParse({ ...output, privateData: "unexpected" }).success).toBe(false);
    expect(approvedTaskBatchSchema.safeParse({ projectId: request.projectId, tasks: output.tasks }).success).toBe(true);
    expect(approvedTaskBatchSchema.safeParse({ projectId: request.projectId, tasks: [{ ...output.tasks[0], priority: "critical" }] }).success).toBe(false);
    expect(approvedTaskBatchSchema.safeParse({ projectId: request.projectId, tasks: [] }).success).toBe(false);
  });

  it("serializes the exact approved task batch deterministically and binds a digest", () => {
    const batch = approvedTaskBatchSchema.parse({ projectId: request.projectId, tasks: output.tasks });
    const serialized = serializeApprovedTaskBatch(batch);
    expect(serialized.payload).toBe(JSON.stringify(batch));
    expect(serialized.digest).toMatch(/^[a-f0-9]{64}$/);
    expect(serializeApprovedTaskBatch(batch).digest).toBe(serialized.digest);
  });
});
