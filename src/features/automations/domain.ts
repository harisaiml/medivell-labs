import { z } from "zod";

const apiListSchema = <T extends z.ZodType>(item: T) => z.object({
  data: z.array(item).max(250),
  nextCursor: z.string().nullable().optional(),
});

const workflowSchema = z.object({
  id: z.string().min(1).max(200),
  name: z.string().min(1).max(500),
  active: z.boolean().optional().default(false),
  isArchived: z.boolean().optional().default(false),
  updatedAt: z.iso.datetime().nullable().optional().default(null),
});

const executionSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String).pipe(z.string().min(1).max(200)),
  workflowId: z.string().min(1).max(200).optional().default(""),
  status: z.string().max(64).optional(),
  finished: z.boolean().optional(),
  startedAt: z.iso.datetime().nullable().optional().default(null),
  stoppedAt: z.iso.datetime().nullable().optional().default(null),
});

export const n8nWorkflowsSchema = apiListSchema(workflowSchema);
export const n8nExecutionsSchema = apiListSchema(executionSchema);

export type N8nWorkflow = {
  id: string;
  name: string;
  active: boolean;
  isArchived: boolean;
  updatedAt: string | null;
};

export type N8nExecution = {
  id: string;
  workflowId: string;
  status: "Succeeded" | "Failed" | "Running" | "Waiting" | "Crashed" | "Unknown";
  startedAt: string | null;
};

export type AiWorkflowsData = {
  workflows: N8nWorkflow[];
  executions: N8nExecution[];
  instanceUrl: string;
  truncated: boolean;
};

export function parseN8nWorkflows(input: unknown): N8nWorkflow[] {
  const parsed = n8nWorkflowsSchema.parse(input);
  return parsed.data.map(({ id, name, active, isArchived, updatedAt }) => ({ id, name, active, isArchived, updatedAt }));
}

export function parseN8nExecutions(input: unknown): N8nExecution[] {
  const parsed = n8nExecutionsSchema.parse(input);
  return parsed.data.map((execution) => {
    const state = execution.status?.toLowerCase();
    const status: N8nExecution["status"] = state === "success" || (!state && execution.finished) ? "Succeeded"
      : state === "error" ? "Failed"
      : state === "running" ? "Running"
      : state === "waiting" ? "Waiting"
      : state === "crashed" ? "Crashed"
      : "Unknown";
    return { id: execution.id, workflowId: execution.workflowId, status, startedAt: execution.startedAt };
  });
}
