import { describe, expect, it } from "vitest";
import {
  createMilestoneSchema, createProjectSchema, createTaskSchema, projectStatuses,
  projectTemplates, toggleMilestoneSchema, updateProjectStatusSchema, updateTaskStatusSchema,
} from "./domain";

const projectId = "f65e3e54-5926-4809-9cff-6c24cbe80f02";
const clientId = "39380cd4-bdfa-4d60-a2ec-e1d972bbb315";

describe("project delivery validation", () => {
  it("accepts a client-linked project and normalizes optional fields", () => {
    expect(createProjectSchema.parse({ clientId, name: "Website refresh", description: "  ", startsOn: "", dueOn: "2027-01-30", templateKey: "blank" })).toEqual({
      clientId, name: "Website refresh", description: null, startsOn: null, dueOn: "2027-01-30", templateKey: "blank",
    });
  });

  it("rejects invalid owners, names, and dates at the form boundary", () => {
    expect(createProjectSchema.safeParse({ clientId: "bad", name: "X", description: "", startsOn: "", dueOn: "2027-02-30", templateKey: "blank" }).success).toBe(false);
    expect(createProjectSchema.safeParse({ clientId, name: "Website refresh", description: "", startsOn: "2027-02-10", dueOn: "2027-02-09", templateKey: "blank" }).success).toBe(false);
    expect(createProjectSchema.safeParse({ clientId, name: "Website refresh", description: "", startsOn: "", dueOn: "", templateKey: "unknown" }).success).toBe(false);
  });

  it("offers bounded built-in checklists and keeps blank projects empty", () => {
    expect(projectTemplates).toHaveLength(4);
    expect(projectTemplates[0].milestones).toEqual([]);
    for (const template of projectTemplates.slice(1)) {
      expect(template.milestones).toHaveLength(4);
      expect(template.milestones.every((milestone) => milestone.tasks.length <= 3)).toBe(true);
    }
  });

  it("accepts only known project states", () => {
    expect(projectStatuses).toContain("on_hold");
    expect(updateProjectStatusSchema.safeParse({ projectId, status: "active" }).success).toBe(true);
    expect(updateProjectStatusSchema.safeParse({ projectId, status: "deleted" }).success).toBe(false);
  });

  it("validates milestones and treats an empty due date as null", () => {
    expect(createMilestoneSchema.parse({ projectId, title: "Design approval", description: "", dueOn: "" }).dueOn).toBeNull();
    expect(createMilestoneSchema.safeParse({ projectId, title: "x", description: "", dueOn: "" }).success).toBe(false);
  });

  it("validates task priority, optional milestone, and status", () => {
    expect(createTaskSchema.parse({ projectId, milestoneId: "", title: "Prepare copy", description: "", priority: "high", dueOn: "" }).milestoneId).toBeNull();
    expect(createTaskSchema.safeParse({ projectId, milestoneId: "", title: "Prepare copy", description: "", priority: "critical", dueOn: "" }).success).toBe(false);
    expect(updateTaskStatusSchema.safeParse({ projectId, taskId: clientId, status: "blocked" }).success).toBe(true);
    expect(updateTaskStatusSchema.safeParse({ projectId, taskId: clientId, status: "deleted" }).success).toBe(false);
  });

  it("parses milestone completion strictly", () => {
    expect(toggleMilestoneSchema.parse({ projectId, milestoneId: clientId, completed: "true" }).completed).toBe(true);
    expect(toggleMilestoneSchema.safeParse({ projectId, milestoneId: clientId, completed: "yes" }).success).toBe(false);
  });
});
