import { redirect } from "next/navigation";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { SalesOps } from "@/features/sales-ops/components/sales-ops";
import { loadSalesOps } from "@/features/sales-ops/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

export const metadata = { title: "VSL / Sales Ops" };

export default async function Page() {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const data = await loadSalesOps();
  return <ProtectedWorkspace><SalesOps {...data} /></ProtectedWorkspace>;
}
