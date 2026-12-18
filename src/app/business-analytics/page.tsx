import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { BusinessAnalytics } from "@/features/business-analytics/components/business-analytics";
import { loadBusinessAnalytics } from "@/features/business-analytics/queries";

export const metadata = { title: "Business Analytics" };

export default async function BusinessAnalyticsPage() {
  const data = await loadBusinessAnalytics();
  return <ProtectedWorkspace><BusinessAnalytics {...data} /></ProtectedWorkspace>;
}
