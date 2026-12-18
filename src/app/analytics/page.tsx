import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { AiUsageDashboard } from "@/features/analytics/components/ai-usage-dashboard";
import { AiSafetyReview } from "@/features/analytics/components/ai-safety-review";
import { loadAiUsageDashboard } from "@/features/analytics/queries";
import { loadAiSafetyReview } from "@/features/analytics/safety-queries";

export const metadata = { title: "AI Usage" };

export default async function Page() {
  const [data, safetyData] = await Promise.all([loadAiUsageDashboard(), loadAiSafetyReview()]);
  return <ProtectedWorkspace><AiUsageDashboard {...data} /><AiSafetyReview data={safetyData} /></ProtectedWorkspace>;
}
