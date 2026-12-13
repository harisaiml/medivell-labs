import { redirect } from "next/navigation";
import { CrmWorkspace } from "@/features/crm/components/crm-workspace";
import { loadCrmWorkspace } from "@/features/crm/queries";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { hasSupabaseEnv } from "@/lib/validation/env";

type CrmPageProps = { searchParams: Promise<{ q?: string; status?: string; source?: string; page?: string }> };

export default async function CrmPage({ searchParams }: CrmPageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const params = await searchParams;
  const data = await loadCrmWorkspace(params);
  return <ProtectedWorkspace><CrmWorkspace {...data} /></ProtectedWorkspace>;
}
