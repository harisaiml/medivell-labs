import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ProtectedWorkspace } from "@/components/workspace/protected-workspace";
import { ProjectDetail } from "@/features/projects/components/project-detail";
import { loadProjectDetail } from "@/features/projects/queries";
import { hasSupabaseEnv } from "@/lib/validation/env";

type ProjectDetailPageProps = { params: Promise<{ projectId: string }> };

export const metadata = { title: "Project details" };

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  if (!hasSupabaseEnv(process.env)) redirect("/");
  const { projectId } = await params;
  if (!z.uuid().safeParse(projectId).success) notFound();
  const data = await loadProjectDetail(projectId);
  return <ProtectedWorkspace><ProjectDetail {...data} /></ProtectedWorkspace>;
}
