import { randomUUID } from "node:crypto";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { PlanningWorkspace } from "@/features/planning/components/planning-workspace";
import { loadPlanningProjectOptions } from "@/features/planning/queries";

export const metadata = { title: "Planning" };

export default async function Page() {
  const options = await loadPlanningProjectOptions();
  return <ProtectedWorkspace><PlanningWorkspace initialIdempotencyKey={randomUUID()} projects={options.projects} projectsError={options.error} /></ProtectedWorkspace>;
}
