import { redirect } from "next/navigation";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { ProjectWorkspace } from "@/features/projects/components/project-workspace";
import { loadProjectsWorkspace } from "@/features/projects/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

type ProjectsPageProps = { searchParams: Promise<{ q?: string; status?: string; clientId?: string; page?: string }> };

export const metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: ProjectsPageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const data = await loadProjectsWorkspace(await searchParams);
  return <ProtectedWorkspace><ProjectWorkspace {...data} /></ProtectedWorkspace>;
}
