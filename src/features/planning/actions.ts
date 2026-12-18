"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { AiGatewayError, runConfigured } from "@/lib/ai";
import { createAiArtifact } from "@/lib/ai/artifacts";
import { createClient } from "@/lib/supabase/server";
import { approvedTaskBatchSchema, planningOutputSchema, planningRequestSchema, serializeApprovedTaskBatch, type PlanningOutput } from "./domain";
import { preparePlanningPayload } from "./server-payload";

export type PlanningPreviewState = { preview: Awaited<ReturnType<typeof preparePlanningPayload>>["data"]; error: string | null };
export type TaskBatchActionState = { approvalId: string | null; createdCount: number | null; error: string | null };
export type PlanningRunState = { output: PlanningOutput | null; runId: string | null; projectId: string | null; projectName: string | null; error: string | null; idempotencyKey: string };
const field = (formData: FormData, name: string) => { const value = formData.get(name); return typeof value === "string" ? value : ""; };
const uuidSchema = planningRequestSchema.shape.idempotencyKey;

function parseRequest(formData: FormData) {
  return planningRequestSchema.safeParse({ goal: field(formData, "goal"), context: field(formData, "context"), projectId: field(formData, "projectId"), idempotencyKey: field(formData, "idempotencyKey"), providerNotice: field(formData, "providerNotice") });
}

export async function previewPlanningAction(_previous: PlanningPreviewState, formData: FormData): Promise<PlanningPreviewState> {
  const parsed = parseRequest(formData);
  if (!parsed.success) return { preview: null, error: "Enter a valid goal and acknowledge the provider data notice." };
  const prepared = await preparePlanningPayload(parsed.data);
  return { preview: prepared.data, error: prepared.error };
}

export async function runPlanningAction(_previous: PlanningRunState, formData: FormData): Promise<PlanningRunState> {
  const nextKey = randomUUID();
  const parsed = parseRequest(formData);
  if (!parsed.success) return { output: null, runId: null, projectId: null, projectName: null, error: "The reviewed request is invalid. Review it again before running.", idempotencyKey: nextKey };
  const reviewDigest = field(formData, "reviewDigest");
  if (!/^[a-f0-9]{64}$/.test(reviewDigest) || field(formData, "reviewConfirmed") !== "true") return { output: null, runId: null, projectId: null, projectName: null, error: "Review and confirm the exact request before planning.", idempotencyKey: nextKey };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { output: null, runId: null, projectId: null, projectName: null, error: "Sign in to use the Planning Agent.", idempotencyKey: nextKey };
  const prepared = await preparePlanningPayload(parsed.data);
  if (prepared.error || !prepared.data) return { output: null, runId: null, projectId: null, projectName: null, error: prepared.error ?? "Could not validate the reviewed request.", idempotencyKey: nextKey };
  if (prepared.data.digest !== reviewDigest) return { output: null, runId: null, projectId: null, projectName: null, error: "The project or AI configuration changed after review. Review the request again.", idempotencyKey: nextKey };
  const recentSince = new Date(Date.now() - 30_000).toISOString();
  const { count, error: rateError } = await supabase.from("ai_agent_runs").select("id", { count: "exact", head: true }).eq("owner_id", user.id).eq("agent_key", "planning").gte("created_at", recentSince);
  if (rateError || (count ?? 0) > 0) return { output: null, runId: null, projectId: null, projectName: null, error: "Please wait 30 seconds between planning requests.", idempotencyKey: nextKey };
  try {
    const result = await runConfigured({ agent: "planning", idempotencyKey: parsed.data.idempotencyKey, system: prepared.data.system, input: prepared.data.input, outputSchema: planningOutputSchema, expectedProvider: prepared.data.provider, expectedModel: prepared.data.model, expectedSettingsDigest: prepared.data.settingsDigest });
    const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("owner_id", user.id).eq("agent_key", "planning").eq("idempotency_key", parsed.data.idempotencyKey).maybeSingle();
    if (!run) return { output: null, runId: null, projectId: null, projectName: null, error: "The plan was generated but its private run record could not be found.", idempotencyKey: nextKey };
    revalidatePath("/analytics");
    return { output: result.value, runId: run.id, projectId: prepared.data.projectId, projectName: prepared.data.project?.name ?? null, error: null, idempotencyKey: nextKey };
  } catch (error) {
    let message = "The plan could not be generated. Check AI settings and try again.";
    if (error instanceof AiGatewayError) {
      if (error.code === "quota") message = "This planning request exceeds a configured AI spend limit.";
      else if (error.code === "configuration" || error.message.includes("changed after review")) message = error.message;
      else if (error.code === "invalid_request") message = "The planning request exceeds the configured input limit. Shorten it and try again.";
    }
    return { output: null, runId: null, projectId: null, projectName: null, error: message, idempotencyKey: nextKey };
  }
}

export async function savePlanningArtifactAction(formData: FormData) {
  const runId = field(formData, "runId");
  let output: unknown;
  try { output = JSON.parse(field(formData, "output")); } catch { return { error: "Plan artifact details are invalid." }; }
  const parsed = planningOutputSchema.safeParse(output);
  if (!uuidSchema.safeParse(runId).success || !parsed.success) return { error: "Plan artifact details are invalid." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in to save a private plan." };
  const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("owner_id", user.id).eq("agent_key", "planning").eq("status", "succeeded").eq("id", runId).maybeSingle();
  if (!run) return { error: "Only completed Planning Agent results can be saved." };
  const result = await createAiArtifact({ runId, fileName: "planning-plan.json", content: JSON.stringify(parsed.data, null, 2) });
  if (result.error) return { error: result.error };
  revalidatePath("/analytics");
  return { error: null };
}

export async function approveTaskBatchAction(_previous: TaskBatchActionState, formData: FormData): Promise<TaskBatchActionState> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { approvalId: null, createdCount: null, error: "Sign in to approve project tasks." };
  const runId = field(formData, "runId");
  const existingApprovalId = field(formData, "approvalId");
  if (!existingApprovalId && field(formData, "approvalConfirmed") !== "true") return { approvalId: null, createdCount: null, error: "Review and explicitly approve the exact task batch before creating tasks." };
  let approvalId: string;
  let batch: ReturnType<typeof approvedTaskBatchSchema.parse> | null = null;

  if (existingApprovalId) {
    const parsedId = uuidSchema.safeParse(existingApprovalId);
    if (!parsedId.success) return { approvalId: null, createdCount: null, error: "Task approval reference is invalid." };
    approvalId = parsedId.data;
    const { data: approval, error } = await supabase.from("ai_approval_requests").select("id,run_id,action_key,status,proposal_payload")
      .eq("id", approvalId).eq("owner_id", user.id).eq("run_id", runId).maybeSingle();
    if (error || !approval || approval.action_key !== "planning.create_tasks") return { approvalId: null, createdCount: null, error: "The task approval is unavailable." };
    if (approval.status === "executed") return { approvalId, createdCount: 0, error: null };
    if (!approval.proposal_payload) return { approvalId, createdCount: null, error: "The approved task payload is unavailable." };
    try { batch = approvedTaskBatchSchema.parse(JSON.parse(approval.proposal_payload)); }
    catch { return { approvalId, createdCount: null, error: "The approved task payload is invalid." }; }
    const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("id", runId).eq("owner_id", user.id).eq("agent_key", "planning").eq("status", "succeeded").maybeSingle();
    if (!run || approval.status === "denied" || approval.status === "expired") return { approvalId: null, createdCount: null, error: "This planning run or approval is no longer available." };
    if (approval.status === "pending") {
      const { data: decision, error: decisionError } = await supabase.rpc("decide_ai_approval", { p_approval_id: approvalId, p_approve: true });
      if (decisionError || decision !== "approved") return { approvalId, createdCount: null, error: "Could not record your task approval. It may have expired; review and approve a new batch." };
    }
  } else {
    const parsedRunId = uuidSchema.safeParse(runId);
    let proposal: unknown;
    try { proposal = JSON.parse(field(formData, "taskBatch")); } catch { return { approvalId: null, createdCount: null, error: "Review the proposed tasks and try again." }; }
    const parsedBatch = approvedTaskBatchSchema.safeParse(proposal);
    if (!parsedRunId.success || !parsedBatch.success) return { approvalId: null, createdCount: null, error: "The proposed task batch is invalid." };
    batch = parsedBatch.data;
    const [{ data: run }, { data: project }] = await Promise.all([
      supabase.from("ai_agent_runs").select("id").eq("id", parsedRunId.data).eq("owner_id", user.id).eq("agent_key", "planning").eq("status", "succeeded").maybeSingle(),
      supabase.from("projects").select("id,name,status").eq("id", batch.projectId).eq("owner_id", user.id).in("status", ["planning", "active", "on_hold"]).maybeSingle(),
    ]);
    if (!run || !project) return { approvalId: null, createdCount: null, error: "The planning run or target project is no longer available." };
    const { payload, digest: argumentsSha256 } = serializeApprovedTaskBatch(batch);
    if (Buffer.byteLength(payload, "utf8") > 24000) return { approvalId: null, createdCount: null, error: "The task batch is too large. Shorten task descriptions and try again." };
    const { data: approval, error: insertError } = await supabase.from("ai_approval_requests").insert({
      owner_id: user.id, run_id: run.id, action_key: "planning.create_tasks", arguments_sha256: argumentsSha256,
      target_ids: [batch.projectId], proposal_payload: payload,
      preview: `Create ${batch.tasks.length} reviewed task${batch.tasks.length === 1 ? "" : "s"} in ${project.name}.`,
      expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
    }).select("id").single();
    if (insertError || !approval) return { approvalId: null, createdCount: null, error: "Could not prepare the owner approval. Review the task batch and try again." };
    approvalId = approval.id;
    const { data: decision, error: decisionError } = await supabase.rpc("decide_ai_approval", { p_approval_id: approvalId, p_approve: true });
    if (decisionError || decision !== "approved") return { approvalId, createdCount: null, error: "Your approval request was saved, but approval did not complete. Use retry to continue." };
  }

  const { data: createdCount, error: executionError } = await supabase.rpc("apply_approved_task_batch", { p_approval_id: approvalId });
  if (executionError || createdCount === null) return { approvalId, createdCount: null, error: "Approval is recorded, but task creation did not complete. Retry safely to continue." };
  revalidatePath("/projects");
  revalidatePath(`/projects/${batch?.projectId}`);
  revalidatePath("/analytics");
  return { approvalId, createdCount, error: null };
}
