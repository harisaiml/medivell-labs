import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AiWorkflows } from "@/features/automations/components/ai-workflows";
import { loadAiWorkflows } from "@/features/automations/queries";

export const metadata = { title: "AI Workflows" };

export default async function Page() {
  const result = await loadAiWorkflows();
  return <ProtectedWorkspace><AiWorkflows {...result} /></ProtectedWorkspace>;
}
