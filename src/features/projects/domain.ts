import { z } from "zod";

export const projectStatuses = ["planning", "active", "on_hold", "completed", "cancelled"] as const;
export const taskStatuses = ["todo", "in_progress", "blocked", "done"] as const;
export const taskPriorities = ["low", "normal", "high", "urgent"] as const;

export const projectTemplates = [
  {
    key: "blank",
    name: "Blank project",
    description: "Start with an empty project and add your own delivery plan.",
    milestones: [],
  },
  {
    key: "website_landing_page",
    name: "Website & landing page",
    description: "A practical path from discovery through launch.",
    milestones: [
      { title: "Discovery & scope", tasks: ["Confirm goals and audience", "Gather content and requirements"] },
      { title: "Design", tasks: ["Create page structure", "Review and approve visual direction"] },
      { title: "Build", tasks: ["Implement approved pages", "Connect forms and integrations"] },
      { title: "QA & launch", tasks: ["Test responsive layouts", "Publish and verify the live site"] },
    ],
  },
  {
    key: "brand_identity",
    name: "Brand identity",
    description: "Guide a brand from positioning to a ready-to-use identity kit.",
    milestones: [
      { title: "Discovery", tasks: ["Collect references and inputs", "Confirm positioning and audience"] },
      { title: "Creative direction", tasks: ["Present initial concepts", "Approve a visual direction"] },
      { title: "Identity design", tasks: ["Develop logo and visual system", "Review final design refinements"] },
      { title: "Handoff", tasks: ["Prepare final brand assets", "Deliver usage guidelines"] },
    ],
  },
  {
    key: "ai_workflow_delivery",
    name: "AI workflow delivery",
    description: "A scoped workflow delivery from requirements through handoff.",
    milestones: [
      { title: "Requirements", tasks: ["Map the current process", "Confirm success criteria and safeguards"] },
      { title: "Workflow build", tasks: ["Configure the workflow", "Connect approved services"] },
      { title: "Testing", tasks: ["Run representative scenarios", "Resolve issues and confirm safeguards"] },
      { title: "Handoff", tasks: ["Document operation and recovery", "Review the workflow with the client"] },
    ],
  },
] as const;

export const projectTemplateKeys = projectTemplates.map(({ key }) => key) as [
  (typeof projectTemplates)[number]["key"],
  ...(typeof projectTemplates)[number]["key"][],
];

const optionalDate = z.union([z.literal(""), z.iso.date()]).transform((value) => value || null);
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);

export const createProjectSchema = z.object({
  clientId: z.uuid(),
  name: z.string().trim().min(2).max(160),
  description: optionalText(3000),
  startsOn: optionalDate,
  dueOn: optionalDate,
  templateKey: z.enum(projectTemplateKeys),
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
