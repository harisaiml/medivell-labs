import { redirect } from "next/navigation";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { FinanceWorkspace } from "@/features/finance/components/finance-workspace";
import { loadFinanceWorkspace } from "@/features/finance/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

export default async function FinancePage() {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const data = await loadFinanceWorkspace();
  return <ProtectedWorkspace><FinanceWorkspace {...data} /></ProtectedWorkspace>;
}
