"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { AiGatewayError } from "@/lib/ai";
import { runConfiguredResearch } from "@/lib/ai/research-run";
import { createAiArtifact } from "@/lib/ai/artifacts";
import { createClient } from "@/lib/supabase/server";
import { researchReportSchema, researchRequestSchema } from "./domain";
import { prepareResearchPayload, researchConfirmationSchema } from "./server-payload";

export type ResearchPreviewState = { preview: Awaited<ReturnType<typeof prepareResearchPayload>>["data"]; error: string | null };
export type ResearchRunState = { result: { report: string; sources: { title: string; url: string; retrievedOn: string }[]; searchCalls: number; runId: string; estimatedCostUsd: number } | null; error: string | null; idempotencyKey: string };
const field = (formData: FormData, name: string) => { const value = formData.get(name); return typeof value === "string" ? value : ""; };
function parseRequest(formData: FormData) {
  const domains = field(formData, "allowedDomains").split(/[\s,]+/).filter(Boolean);
  return researchRequestSchema.safeParse({ question: field(formData, "question"), geography: field(formData, "geography"), industry: field(formData, "industry"), service: field(formData, "service"), timeWindow: field(formData, "timeWindow"), allowedDomains: domains, idempotencyKey: field(formData, "idempotencyKey") });
}

export async function previewResearchAction(_previous: ResearchPreviewState, formData: FormData): Promise<ResearchPreviewState> {
  const parsed = parseRequest(formData);
  if (!parsed.success) return { preview: null, error: "Enter a valid question and domain list." };
  const prepared = await prepareResearchPayload(parsed.data);
  return { preview: prepared.data, error: prepared.error };
}

export async function runResearchAction(_previous: ResearchRunState, formData: FormData): Promise<ResearchRunState> {
  const nextKey = randomUUID();
  const parsed = parseRequest(formData);
  if (!parsed.success) return { result: null, error: "The reviewed request is invalid. Review it again before running." , idempotencyKey: nextKey };
  const confirmation = researchConfirmationSchema.safeParse({ reviewDigest: field(formData, "reviewDigest"), reviewConfirmed: field(formData, "reviewConfirmed") });
  if (!confirmation.success) return { result: null, error: "Review and confirm the exact request before searching.", idempotencyKey: nextKey };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { result: null, error: "Sign in to run research.", idempotencyKey: nextKey };
  const prepared = await prepareResearchPayload(parsed.data);
  if (prepared.error || !prepared.data) return { result: null, error: prepared.error ?? "Could not verify the reviewed request.", idempotencyKey: nextKey };
  if (prepared.data.digest !== confirmation.data.reviewDigest) return { result: null, error: "The request or AI configuration changed after review. Review it again.", idempotencyKey: nextKey };
  const since = new Date(Date.now() - 30_000).toISOString();
  const { count, error } = await supabase.from("ai_agent_runs").select("id", { count: "exact", head: true }).eq("owner_id", user.id).eq("agent_key", "research").gte("created_at", since);
  if (error || (count ?? 0) > 0) return { result: null, error: "Please wait 30 seconds between research requests.", idempotencyKey: nextKey };
  try {
    const result = await runConfiguredResearch({ idempotencyKey: prepared.data.idempotencyKey, system: prepared.data.system, input: prepared.data.input, settingsDigest: prepared.data.settingsDigest, allowedDomains: prepared.data.allowedDomains, expectedProvider: "openai", expectedModel: prepared.data.model });
    revalidatePath("/analytics");
    return { result, error: null, idempotencyKey: nextKey };
  } catch (error) {
    let message = "Research could not complete. Check AI settings and try again.";
    if (error instanceof AiGatewayError) {
      if (error.code === "quota") message = error.message;
      else if (error.message.includes("changed after review")) message = "AI settings changed after review. Review the request again.";
      else if (error.code === "configuration") message = error.message;
      else if (error.code === "invalid_request") message = error.message;
      else if (error.code === "incomplete") message = "The provider returned incomplete research. Try a narrower question.";
    }
    return { result: null, error: message, idempotencyKey: nextKey };
  }
}

export async function saveResearchArtifactAction(formData: FormData) {
  const runId = field(formData, "runId");
  let sources: unknown;
  try { sources = JSON.parse(field(formData, "sources") || "null"); } catch { return { error: "Research artifact details are invalid." }; }
  const parsed = researchReportSchema.safeParse({ report: field(formData, "report"), sources, searchCalls: Number(field(formData, "searchCalls")) });
  if (!zUuid(runId) || !parsed.success) return { error: "Research artifact details are invalid." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in to save a private research artifact." };
  const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("owner_id", user.id).eq("agent_key", "research").eq("status", "succeeded").eq("id", runId).maybeSingle();
  if (!run) return { error: "Only completed research runs can be saved." };
  const content = `${parsed.data.report}\n\nSources\n${parsed.data.sources.map((source, index) => `${index + 1}. ${source.title} — ${source.url} (retrieved ${source.retrievedOn})`).join("\n")}`;
  const result = await createAiArtifact({ runId, fileName: "research-report.md", content });
  return { error: result.error };
}

function zUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
