import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { ExecutiveDashboard } from "@/features/dashboard/components/executive-dashboard";
import { loadExecutiveDashboard } from "@/features/dashboard/queries";

export const metadata = { title: "Overview" };

export default async function DashboardPage() {
  const data = await loadExecutiveDashboard();
  return <ProtectedWorkspace><ExecutiveDashboard {...data} /></ProtectedWorkspace>;
}
