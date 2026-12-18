import { redirect } from "next/navigation";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { LeadMagnets } from "@/features/lead-magnets/components/lead-magnets";
import { loadLeadMagnets } from "@/features/lead-magnets/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

export const metadata = { title: "Lead Magnets" };

export default async function Page() {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const data = await loadLeadMagnets();
  return <ProtectedWorkspace><LeadMagnets {...data} /></ProtectedWorkspace>;
}
