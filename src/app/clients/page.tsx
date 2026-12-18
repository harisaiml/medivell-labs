import { redirect } from "next/navigation";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { ClientWorkspace } from "@/features/clients/components/client-workspace";
import { loadClientsWorkspace } from "@/features/clients/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

type ClientsPageProps = { searchParams: Promise<{ q?: string; status?: string; page?: string }> };

export const metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: ClientsPageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const data = await loadClientsWorkspace(await searchParams);
  return <ProtectedWorkspace><ClientWorkspace {...data} /></ProtectedWorkspace>;
}
