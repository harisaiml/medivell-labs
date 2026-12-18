import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { ClientDetail } from "@/features/clients/components/client-detail";
import { loadClientDetail } from "@/features/clients/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

type ClientDetailPageProps = { params: Promise<{ clientId: string }> };

export const metadata = { title: "Client details" };

export default async function ClientDetailPage({ params }: ClientDetailPageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const { clientId } = await params;
  if (!z.uuid().safeParse(clientId).success) notFound();
  const data = await loadClientDetail(clientId);
  return <ProtectedWorkspace><ClientDetail {...data} /></ProtectedWorkspace>;
}
