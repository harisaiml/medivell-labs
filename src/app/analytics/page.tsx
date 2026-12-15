import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AiUsageDashboard } from "@/features/analytics/components/ai-usage-dashboard";
import { loadAiUsageDashboard } from "@/features/analytics/queries";

export default async function Page() {
  const data = await loadAiUsageDashboard();
  return <ProtectedWorkspace><AiUsageDashboard {...data} /></ProtectedWorkspace>;
}
