import { z } from "zod";

export const projectStatuses = ["planning", "active", "on_hold", "completed", "cancelled"] as const;
export const taskStatuses = ["todo", "in_progress", "blocked", "done"] as const;
export const taskPriorities = ["low", "normal", "high", "urgent"] as const;

const optionalDate = z.union([z.literal(""), z.iso.date()]).transform((value) => value || null);
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);

export const createProjectSchema = z.object({
  clientId: z.uuid(),
  name: z.string().trim().min(2).max(160),
  description: optionalText(3000),
  startsOn: optionalDate,
  dueOn: optionalDate,
}).refine(({ startsOn, dueOn }) => !startsOn || !dueOn || dueOn >= startsOn, {
  path: ["dueOn"],
  message: "The due date must be on or after the start date.",
});

export const updateProjectStatusSchema = z.object({
  projectId: z.uuid(),
  status: z.enum(projectStatuses),
});

export const createMilestoneSchema = z.object({
  projectId: z.uuid(),
  title: z.string().trim().min(2).max(160),
  description: optionalText(2000),
  dueOn: optionalDate,
});

export const toggleMilestoneSchema = z.object({
  projectId: z.uuid(),
  milestoneId: z.uuid(),
  completed: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export const createTaskSchema = z.object({
  projectId: z.uuid(),
  milestoneId: z.union([z.literal(""), z.uuid()]).transform((value) => value || null),
  title: z.string().trim().min(2).max(160),
  description: optionalText(2000),
  priority: z.enum(taskPriorities),
  dueOn: optionalDate,
});

export const updateTaskStatusSchema = z.object({
  projectId: z.uuid(),
  taskId: z.uuid(),
  status: z.enum(taskStatuses),
});

export const projectStatusLabels: Record<(typeof projectStatuses)[number], string> = {
  planning: "Planning",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const taskStatusLabels: Record<(typeof taskStatuses)[number], string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

export const taskPriorityLabels: Record<(typeof taskPriorities)[number], string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};
