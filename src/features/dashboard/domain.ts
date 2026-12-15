import { z } from "zod";

export const dashboardCurrencies = ["PKR", "USD", "GBP", "AUD", "CAD"] as const;
const currencyTotalsSchema = z.object({
  currencyCode: z.enum(dashboardCurrencies),
  count: z.number().int().nonnegative(),
  amount: z.number().nonnegative(),
});
const taskPriority = z.enum(["low", "normal", "high", "urgent"]);

const taskAttentionSchema = z.object({
  taskId: z.uuid(), taskTitle: z.string().min(1).max(160),
  status: z.enum(["todo", "in_progress", "blocked"]), priority: taskPriority,
  dueOn: z.iso.date().nullable(), projectId: z.uuid(), projectName: z.string().min(1).max(160),
});
const todayTaskSchema = z.object({
  taskId: z.uuid(), taskTitle: z.string().min(1).max(160), priority: taskPriority,
  dueOn: z.iso.date(), projectId: z.uuid(), projectName: z.string().min(1).max(160),
});

export const executiveDashboardSchema = z.object({
  timezone: z.string().min(1).max(100),
  businessDate: z.iso.date(),
  monthStart: z.iso.date(),
  activeLeadCount: z.number().int().nonnegative(),
  opportunities: z.array(currencyTotalsSchema).max(5),
  monthlyRevenue: z.array(currencyTotalsSchema).max(5),
  outstandingInvoices: z.array(currencyTotalsSchema).max(5),
  activeProjectCount: z.number().int().nonnegative(),
  attentionTaskCount: z.number().int().nonnegative(),
  overdueTasks: z.array(taskAttentionSchema).max(8),
  todayTasks: z.array(todayTaskSchema).max(8),
  followUpCount: z.number().int().nonnegative(),
  dueFollowUps: z.array(z.object({
    followUpId: z.uuid(), leadId: z.uuid(), companyName: z.string().min(1).max(160), dueAt: z.iso.datetime({ offset: true }),
  })).max(8),
}).strict();

export type ExecutiveDashboardData = z.infer<typeof executiveDashboardSchema>;
