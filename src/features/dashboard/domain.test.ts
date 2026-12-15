import { describe, expect, it } from "vitest";
import { executiveDashboardSchema } from "./domain";

const summary = {
  timezone: "Asia/Karachi", businessDate: "2026-12-15", monthStart: "2026-12-01",
  activeLeadCount: 4,
  opportunities: [{ currencyCode: "USD", count: 2, amount: 1500 }, { currencyCode: "PKR", count: 1, amount: 250000 }],
  monthlyRevenue: [{ currencyCode: "USD", count: 1, amount: 300 }],
  outstandingInvoices: [{ currencyCode: "PKR", count: 1, amount: 40000 }],
  activeProjectCount: 3, attentionTaskCount: 1,
  overdueTasks: [{ taskId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", taskTitle: "Review draft", status: "blocked", priority: "high", dueOn: null, projectId: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", projectName: "Website" }],
  todayTasks: [{ taskId: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", taskTitle: "Send assets", priority: "normal", dueOn: "2026-12-15", projectId: "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", projectName: "Identity" }],
  followUpCount: 1,
  dueFollowUps: [{ followUpId: "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", leadId: "f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", companyName: "Example Co", dueAt: "2026-12-15T12:00:00.000Z" }],
};

describe("executive dashboard summary validation", () => {
  it("accepts grouped currency totals without combining them", () => {
    const parsed = executiveDashboardSchema.parse(summary);
    expect(parsed.opportunities).toHaveLength(2);
    expect(parsed.opportunities.map(({ currencyCode }) => currencyCode)).toEqual(["USD", "PKR"]);
  });

  it("rejects mixed currency codes, invalid counts, extra properties, and overlong lists", () => {
    expect(executiveDashboardSchema.safeParse({ ...summary, monthlyRevenue: [{ currencyCode: "EUR", count: 1, amount: 5 }] }).success).toBe(false);
    expect(executiveDashboardSchema.safeParse({ ...summary, activeLeadCount: -1 }).success).toBe(false);
    expect(executiveDashboardSchema.safeParse({ ...summary, ownerId: "unexpected" }).success).toBe(false);
    expect(executiveDashboardSchema.safeParse({ ...summary, todayTasks: Array(9).fill(summary.todayTasks[0]) }).success).toBe(false);
  });
});
