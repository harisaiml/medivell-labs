"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  createMilestoneSchema, createProjectSchema, createTaskSchema, toggleMilestoneSchema,
  updateProjectStatusSchema, updateTaskStatusSchema,
} from "./domain";

export type ProjectActionState = { error: string | null; success: string | null };
export const initialProjectActionState: ProjectActionState = { error: null, success: null };

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function failure(error = "Could not save this change. Review the fields and try again."): ProjectActionState {
  return { error, success: null };
}

async function ownerContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

function revalidateProject(projectId?: string) {
  revalidatePath("/projects");
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

export async function createProjectAction(_previous: ProjectActionState, formData: FormData): Promise<ProjectActionState> {
  const parsed = createProjectSchema.safeParse({
    clientId: formText(formData, "clientId"), name: formText(formData, "name"),
    description: formText(formData, "description"), startsOn: formText(formData, "startsOn"),
    dueOn: formText(formData, "dueOn"), templateKey: formText(formData, "templateKey"),
  });
  if (!parsed.success) return failure("Choose a client, add a project name, and check the dates.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { data: project, error } = await context.supabase.rpc("create_project_from_template", {
    p_client_id: parsed.data.clientId, p_name: parsed.data.name,
    p_description: parsed.data.description, p_starts_on: parsed.data.startsOn,
    p_due_on: parsed.data.dueOn, p_template_key: parsed.data.templateKey,
  });
  if (error || !project) return failure("Could not create the project. Confirm the client is still available and try again.");
  revalidateProject(project);
  revalidatePath(`/clients/${parsed.data.clientId}`);
  return { error: null, success: "Project created." };
}

export async function updateProjectStatusAction(_previous: ProjectActionState, formData: FormData): Promise<ProjectActionState> {
  const parsed = updateProjectStatusSchema.safeParse({ projectId: formText(formData, "projectId"), status: formText(formData, "status") });
  if (!parsed.success) return failure("Choose a valid project status.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { data, error } = await context.supabase.from("projects").update({ status: parsed.data.status })
    .eq("id", parsed.data.projectId).eq("owner_id", context.user.id).select("id").maybeSingle();
  if (error || !data) return failure("Could not update this project. Try again.");
  revalidateProject(parsed.data.projectId);
  return { error: null, success: "Project status updated." };
}

export async function createMilestoneAction(_previous: ProjectActionState, formData: FormData): Promise<ProjectActionState> {
  const parsed = createMilestoneSchema.safeParse({
    projectId: formText(formData, "projectId"), title: formText(formData, "title"),
    description: formText(formData, "description"), dueOn: formText(formData, "dueOn"),
  });
  if (!parsed.success) return failure("Add a milestone title and check the due date.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("project_milestones").insert({
    owner_id: context.user.id, project_id: parsed.data.projectId, title: parsed.data.title,
    description: parsed.data.description, due_on: parsed.data.dueOn,
  });
  if (error) return failure("Could not add this milestone to the project.");
  revalidateProject(parsed.data.projectId);
  return { error: null, success: "Milestone added." };
}

export async function toggleMilestoneAction(_previous: ProjectActionState, formData: FormData): Promise<ProjectActionState> {
  const parsed = toggleMilestoneSchema.safeParse({
    projectId: formText(formData, "projectId"), milestoneId: formText(formData, "milestoneId"),
    completed: formText(formData, "completed"),
  });
  if (!parsed.success) return failure("Invalid milestone update.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { data, error } = await context.supabase.from("project_milestones")
    .update({ completed_at: parsed.data.completed ? new Date().toISOString() : null })
    .eq("id", parsed.data.milestoneId).eq("project_id", parsed.data.projectId).eq("owner_id", context.user.id)
    .select("id").maybeSingle();
  if (error || !data) return failure("Could not update this milestone. Try again.");
  revalidateProject(parsed.data.projectId);
  return { error: null, success: parsed.data.completed ? "Milestone completed." : "Milestone reopened." };
}

export async function createTaskAction(_previous: ProjectActionState, formData: FormData): Promise<ProjectActionState> {
  const parsed = createTaskSchema.safeParse({
    projectId: formText(formData, "projectId"), milestoneId: formText(formData, "milestoneId"),
    title: formText(formData, "title"), description: formText(formData, "description"),
    priority: formText(formData, "priority"), dueOn: formText(formData, "dueOn"),
  });
  if (!parsed.success) return failure("Add a task title and check its dates and priority.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  if (parsed.data.milestoneId) {
    const { data: milestone, error } = await context.supabase.from("project_milestones").select("id")
      .eq("id", parsed.data.milestoneId).eq("project_id", parsed.data.projectId).eq("owner_id", context.user.id).maybeSingle();
    if (error || !milestone) return failure("Choose a milestone from this project.");
  }
  const { error } = await context.supabase.from("tasks").insert({
    owner_id: context.user.id, project_id: parsed.data.projectId, milestone_id: parsed.data.milestoneId,
    title: parsed.data.title, description: parsed.data.description, priority: parsed.data.priority, due_on: parsed.data.dueOn,
  });
  if (error) return failure("Could not add this task to the project.");
  revalidateProject(parsed.data.projectId);
  return { error: null, success: "Task added." };
}

export async function updateTaskStatusAction(_previous: ProjectActionState, formData: FormData): Promise<ProjectActionState> {
  const parsed = updateTaskStatusSchema.safeParse({
    projectId: formText(formData, "projectId"), taskId: formText(formData, "taskId"), status: formText(formData, "status"),
  });
  if (!parsed.success) return failure("Choose a valid task status.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { data, error } = await context.supabase.from("tasks").update({
    status: parsed.data.status, completed_at: parsed.data.status === "done" ? new Date().toISOString() : null,
  }).eq("id", parsed.data.taskId).eq("project_id", parsed.data.projectId).eq("owner_id", context.user.id)
    .select("id").maybeSingle();
  if (error || !data) return failure("Could not update this task. Try again.");
  revalidateProject(parsed.data.projectId);
  return { error: null, success: "Task status updated." };
}
