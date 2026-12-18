"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { AiGatewayError } from "@/lib/ai";
import { createAiArtifact } from "@/lib/ai/artifacts";
import { runConfiguredLeadDiscovery } from "@/lib/ai/lead-discovery-run";
import { createClient } from "@/lib/supabase/server";
import { approvedLeadDiscoveryBatchSchema, leadDiscoveryOutputSchema, leadDiscoveryRequestSchema, serializeApprovedLeadDiscoveryBatch, type LeadDiscoveryCandidate } from "./domain";
import { findLeadDiscoveryDuplicates } from "./queries";
import { prepareLeadDiscoveryPayload } from "./server-payload";

export type LeadDiscoveryPreviewState = { preview: Awaited<ReturnType<typeof prepareLeadDiscoveryPayload>>["data"]; error: string | null };
export type LeadDiscoveryRunState = { result: { candidates: LeadDiscoveryCandidate[]; sources: { title: string; url: string; retrievedOn: string }[]; searchCalls: number; runId: string; estimatedCostUsd: number } | null; duplicates: Awaited<ReturnType<typeof findLeadDiscoveryDuplicates>>["data"]; duplicateError: string | null; error: string | null; idempotencyKey: string };
export type LeadImportActionState = { approvalId: string | null; createdCount: number | null; error: string | null };
const field = (formData: FormData, name: string) => { const value = formData.get(name); return typeof value === "string" ? value : ""; };

function parseRequest(formData: FormData) {
  const services = field(formData, "services").split(/[,\n]+/).map((item) => item.trim()).filter(Boolean);
  const allowedDomains = field(formData, "allowedDomains").split(/[\s,]+/).filter(Boolean);
  const excludedCompanies = field(formData, "excludedCompanies").split(/\n+/).map((item) => item.trim()).filter(Boolean);
  return leadDiscoveryRequestSchema.safeParse({ industry: field(formData, "industry"), geography: field(formData, "geography"), services, allowedDomains, excludedCompanies, idempotencyKey: field(formData, "idempotencyKey"), providerNotice: field(formData, "providerNotice") });
}

export async function previewLeadDiscoveryAction(_previous: LeadDiscoveryPreviewState, formData: FormData): Promise<LeadDiscoveryPreviewState> {
  const parsed = parseRequest(formData);
  if (!parsed.success) return { preview: null, error: "Enter valid filters, domain limits, and acknowledge the public-search notice." };
  const prepared = await prepareLeadDiscoveryPayload(parsed.data);
  return { preview: prepared.data, error: prepared.error };
}

export async function runLeadDiscoveryAction(_previous: LeadDiscoveryRunState, formData: FormData): Promise<LeadDiscoveryRunState> {
  const nextKey = randomUUID();
  const parsed = parseRequest(formData);
  if (!parsed.success) return { result: null, duplicates: null, duplicateError: null, error: "The reviewed request is invalid. Review it again before searching.", idempotencyKey: nextKey };
  const reviewDigest = field(formData, "reviewDigest");
  if (!/^[a-f0-9]{64}$/.test(reviewDigest) || field(formData, "reviewConfirmed") !== "true") return { result: null, duplicates: null, duplicateError: null, error: "Review and confirm the exact public-search request before running.", idempotencyKey: nextKey };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { result: null, duplicates: null, duplicateError: null, error: "Sign in to use Lead Discovery.", idempotencyKey: nextKey };
  const prepared = await prepareLeadDiscoveryPayload(parsed.data);
  if (prepared.error || !prepared.data) return { result: null, duplicates: null, duplicateError: null, error: prepared.error ?? "Could not validate the reviewed request.", idempotencyKey: nextKey };
  if (prepared.data.digest !== reviewDigest) return { result: null, duplicates: null, duplicateError: null, error: "The request or AI configuration changed after review. Review it again.", idempotencyKey: nextKey };
  const since = new Date(Date.now() - 30_000).toISOString();
  const { count, error: rateError } = await supabase.from("ai_agent_runs").select("id", { count: "exact", head: true }).eq("owner_id", user.id).eq("agent_key", "lead_discovery").gte("created_at", since);
  if (rateError || (count ?? 0) > 0) return { result: null, duplicates: null, duplicateError: null, error: "Please wait 30 seconds between discovery requests.", idempotencyKey: nextKey };
  try {
    const result = await runConfiguredLeadDiscovery({ idempotencyKey: parsed.data.idempotencyKey, system: prepared.data.system, input: prepared.data.input, settingsDigest: prepared.data.settingsDigest, allowedDomains: prepared.data.allowedDomains, expectedProvider: "openai", expectedModel: prepared.data.model });
    const duplicateCheck = await findLeadDiscoveryDuplicates(supabase, user.id, result.candidates);
    revalidatePath("/analytics");
    return { result, duplicates: duplicateCheck.data, duplicateError: duplicateCheck.error, error: null, idempotencyKey: nextKey };
  } catch (error) {
    let message = "Lead discovery could not complete. Check AI settings and try again.";
    if (error instanceof AiGatewayError) {
      if (error.code === "quota") message = error.message;
      else if (error.message.includes("changed after review")) message = "AI settings changed after review. Review the request again.";
      else if (error.code === "configuration") message = error.message;
      else if (error.code === "invalid_request") message = error.message;
      else if (error.code === "incomplete") message = "The provider returned incomplete evidence. Narrow the filters and try again.";
    }
    return { result: null, duplicates: null, duplicateError: null, error: message, idempotencyKey: nextKey };
  }
}

export async function saveLeadDiscoveryArtifactAction(formData: FormData) {
  let output: unknown;
  try { output = JSON.parse(field(formData, "result")); } catch { return { error: "Discovery report details are invalid." }; }
  const parsed = leadDiscoveryOutputSchema.safeParse(output);
  const runId = field(formData, "runId");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(runId) || !parsed.success) return { error: "Discovery report details are invalid." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in to save a private discovery report." };
  const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("owner_id", user.id).eq("agent_key", "lead_discovery").eq("status", "succeeded").eq("id", runId).maybeSingle();
  if (!run) return { error: "Only completed Lead Discovery reports can be saved." };
  const result = await createAiArtifact({ runId, fileName: "lead-discovery.json", content: JSON.stringify(parsed.data, null, 2) });
  return { error: result.error };
}

export async function approveLeadImportAction(_previous: LeadImportActionState, formData: FormData): Promise<LeadImportActionState> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { approvalId: null, createdCount: null, error: "Sign in to import reviewed business leads." };
  const runId = field(formData, "runId");
  const existingApprovalId = field(formData, "approvalId");
  if (!existingApprovalId && field(formData, "approvalConfirmed") !== "true") return { approvalId: null, createdCount: null, error: "Review the selected business records and explicitly approve this exact CRM import." };
  let approvalId: string;
  if (existingApprovalId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existingApprovalId)) return { approvalId: null, createdCount: null, error: "The import approval reference is invalid." };
    approvalId = existingApprovalId;
    const { data: approval, error } = await supabase.from("ai_approval_requests").select("id,run_id,action_key,status,proposal_payload").eq("id", approvalId).eq("owner_id", user.id).eq("run_id", runId).maybeSingle();
    if (error || !approval || approval.action_key !== "lead_discovery.import") return { approvalId: null, createdCount: null, error: "The CRM import approval is unavailable." };
    if (approval.status === "executed") return { approvalId, createdCount: 0, error: null };
    if (!approval.proposal_payload) return { approvalId, createdCount: null, error: "The approved import payload is unavailable." };
    try { approvedLeadDiscoveryBatchSchema.parse(JSON.parse(approval.proposal_payload)); }
    catch { return { approvalId, createdCount: null, error: "The approved import payload is invalid." }; }
    const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("id", runId).eq("owner_id", user.id).eq("agent_key", "lead_discovery").eq("status", "succeeded").maybeSingle();
    if (!run || approval.status === "denied" || approval.status === "expired") return { approvalId: null, createdCount: null, error: "This discovery run or import approval is no longer available." };
    if (approval.status === "pending") {
      const { data: decision, error: decisionError } = await supabase.rpc("decide_ai_approval", { p_approval_id: approvalId, p_approve: true });
      if (decisionError || decision !== "approved") return { approvalId, createdCount: null, error: "Could not record the import approval. It may have expired; review a new batch." };
    }
  } else {
    let payload: unknown;
    try { payload = JSON.parse(field(formData, "batch")); } catch { return { approvalId: null, createdCount: null, error: "Review the selected candidates and try again." }; }
    const parsed = approvedLeadDiscoveryBatchSchema.safeParse(payload);
    if (!parsed.success || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(runId)) return { approvalId: null, createdCount: null, error: "The selected business batch is invalid." };
    const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("id", runId).eq("owner_id", user.id).eq("agent_key", "lead_discovery").eq("status", "succeeded").maybeSingle();
    if (!run) return { approvalId: null, createdCount: null, error: "Only completed discovery runs can be imported." };
    const duplicateCheck = await findLeadDiscoveryDuplicates(supabase, user.id, parsed.data.candidates.map((candidate) => ({ ...candidate, qualification: "Owner-selected for import after reviewing the generated result.", confidence: "medium" as const })));
    if (duplicateCheck.error || duplicateCheck.data?.some((entry) => entry.duplicateLeadIds.length > 0)) return { approvalId: null, createdCount: null, error: duplicateCheck.error ?? "A CRM duplicate appeared. Remove it and review the selected batch again." };
    const { payload: serialized, digest } = serializeApprovedLeadDiscoveryBatch(parsed.data);
    if (Buffer.byteLength(serialized, "utf8") > 24000) return { approvalId: null, createdCount: null, error: "The selected import batch is too large." };
    const { data: approval, error } = await supabase.from("ai_approval_requests").insert({
      owner_id: user.id, run_id: runId, action_key: "lead_discovery.import", arguments_sha256: digest,
      target_ids: [], proposal_payload: serialized,
      preview: `Import ${parsed.data.candidates.length} reviewed business lead${parsed.data.candidates.length === 1 ? "" : "s"} into the CRM.`,
      expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
    }).select("id").single();
    if (error || !approval) return { approvalId: null, createdCount: null, error: "Could not prepare the owner approval. Review the batch and try again." };
    approvalId = approval.id;
    const { data: decision, error: decisionError } = await supabase.rpc("decide_ai_approval", { p_approval_id: approvalId, p_approve: true });
    if (decisionError || decision !== "approved") return { approvalId, createdCount: null, error: "The approval request was saved, but approval did not complete. Retry to continue." };
  }
  const { data: createdCount, error } = await supabase.rpc("import_approved_lead_discovery_batch", { p_approval_id: approvalId });
  if (error || createdCount === null) return { approvalId, createdCount: null, error: error?.message.includes("duplicate") ? "A CRM duplicate appeared before import. Nothing was imported; review the batch again." : "Approval was recorded, but CRM import did not complete. Retry safely to continue." };
  revalidatePath("/crm");
  revalidatePath("/analytics");
  return { approvalId, createdCount, error: null };
}
