import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { projectStatuses } from "./domain";

type Tables = Database["public"]["Tables"];
type Project = Tables["projects"]["Row"];
type Milestone = Tables["project_milestones"]["Row"];
type Task = Tables["tasks"]["Row"];
type Client = Tables["clients"]["Row"];
const pageSize = 40;

export async function loadProjectsWorkspace(search: { q?: string; status?: string; clientId?: string; page?: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const query = (search.q ?? "").trim().replace(/[%_\\]/g, "").slice(0, 80);
  const status = projectStatuses.find((value) => value === search.status) ?? null;
  const clientId = search.clientId && /^[0-9a-f-]{36}$/i.test(search.clientId) ? search.clientId : null;
  const page = Math.max(1, Math.min(10000, Number.parseInt(search.page ?? "1", 10) || 1));
  let projectsQuery = supabase.from("projects").select("*", { count: "exact" })
    .eq("owner_id", user.id).order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (query) projectsQuery = projectsQuery.ilike("name", `%${query}%`);
  if (status) projectsQuery = projectsQuery.eq("status", status);
  if (clientId) projectsQuery = projectsQuery.eq("client_id", clientId);

  const [projectsResult, clientsResult] = await Promise.all([
    projectsQuery,
    supabase.from("clients").select("id, company_name").eq("owner_id", user.id).order("company_name").limit(1000),
  ]);
  if (projectsResult.error || clientsResult.error) {
    return { projects: [] as Project[], clients: [] as Array<Pick<Client, "id" | "company_name">>, taskCounts: {} as Record<string, { complete: number; total: number }>, count: 0, page, pageSize, query, status, clientId, error: "Could not load project records. Try again." };
  }

  const projects = projectsResult.data ?? [];
  const count = projectsResult.count ?? 0;
  const projectIds = projects.map((project) => project.id);
  const taskResult = projectIds.length
    ? await supabase.from("tasks").select("project_id, status").eq("owner_id", user.id).in("project_id", projectIds)
    : { data: [], error: null };
  if (taskResult.error) {
    return { projects, clients: clientsResult.data ?? [], taskCounts: {}, count, page, pageSize, query, status, clientId, error: "Could not load project task progress." };
  }

  const taskCounts: Record<string, { complete: number; total: number }> = {};
  for (const task of taskResult.data ?? []) {
    const progress = taskCounts[task.project_id] ?? { complete: 0, total: 0 };
    progress.total += 1;
    if (task.status === "done") progress.complete += 1;
    taskCounts[task.project_id] = progress;
  }
  return { projects, clients: clientsResult.data ?? [], taskCounts, count, page, pageSize, query, status, clientId, error: null };
}

export async function loadProjectDetail(projectId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: project, error: projectError } = await supabase.from("projects").select("*")
    .eq("id", projectId).eq("owner_id", user.id).maybeSingle();
  if (projectError) return { project: null, client: null, milestones: [] as Milestone[], tasks: [] as Task[], error: "Could not load this project." };
  if (!project) notFound();

  const [clientResult, milestonesResult, tasksResult] = await Promise.all([
    supabase.from("clients").select("id, company_name").eq("id", project.client_id).eq("owner_id", user.id).maybeSingle(),
    supabase.from("project_milestones").select("*").eq("project_id", project.id).eq("owner_id", user.id)
      .order("due_on", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true }).limit(500),
    supabase.from("tasks").select("*").eq("project_id", project.id).eq("owner_id", user.id)
      .order("due_on", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(1000),
  ]);
  if (clientResult.error || milestonesResult.error || tasksResult.error) {
    return { project, client: clientResult.data, milestones: [] as Milestone[], tasks: [] as Task[], error: "Could not load this project's delivery details." };
  }
  return { project, client: clientResult.data, milestones: milestonesResult.data ?? [], tasks: tasksResult.data ?? [], error: null };
}
