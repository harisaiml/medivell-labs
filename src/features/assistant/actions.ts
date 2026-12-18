"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { AiGatewayError, runConfigured } from "@/lib/ai";
import { createAiArtifact } from "@/lib/ai/artifacts";
import { createClient } from "@/lib/supabase/server";
import { assistantOutputSchema, assistantSystemPrompt, parseAssistantRequest } from "./contract";
import { prepareAssistantPayload } from "./server-payload";
import { matchesAssistantPayloadReview } from "./payload-review";
import { z } from "zod";

const saveSchema = z.object({ runId: z.string().uuid(), answer: z.string().trim().min(1).max(12000) }).strict();
const confirmationSchema = z.object({ reviewDigest: z.string().regex(/^[a-f0-9]{64}$/), reviewConfirmed: z.literal("true") }).strict();

export type AssistantActionState = { answer: string | null; runId: string | null; error: string | null; idempotencyKey: string };
export type AssistantPreviewState = { preview: Awaited<ReturnType<typeof prepareAssistantPayload>>["data"]; error: string | null };

function initialAssistantActionState(idempotencyKey: string): AssistantActionState {
  return { answer: null, runId: null, error: null, idempotencyKey };
}

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function parseFormRequest(formData: FormData) {
  return parseAssistantRequest({
    question: field(formData, "question"), context: field(formData, "context"),
    leadIds: formData.getAll("leadIds"), projectIds: formData.getAll("projectIds"),
    providerNotice: field(formData, "providerNotice"), idempotencyKey: field(formData, "idempotencyKey"),
  });
}

function gatewayError(error: unknown) {
  if (!(error instanceof AiGatewayError)) return "The assistant could not complete this request. Check AI settings and try again.";
  if (error.code === "quota") return "This request exceeds a configured AI spend limit.";
  if (error.message.includes("changed after review")) return "AI settings changed after review. Review the request again before running it.";
  if (error.code === "configuration") return "Enable a verified assistant model and save its pricing in AI settings first.";
  if (error.code === "invalid_request") return "The request is too large. Shorten the question or context and try again.";
  return "The assistant could not complete this request. Check AI settings and try again.";
}

export async function previewAssistantAction(_previous: AssistantPreviewState, formData: FormData): Promise<AssistantPreviewState> {
  const parsed = parseFormRequest(formData);
  if (!parsed.success) return { preview: null, error: "Enter a question and acknowledge the provider data notice." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { preview: null, error: "Sign in to review this request." };
  const prepared = await prepareAssistantPayload(supabase, user.id, parsed.data);
  if (prepared.error || !prepared.data) return { preview: null, error: prepared.error ?? "Could not prepare this request for review." };
  return { preview: prepared.data, error: null };
}

export async function runAssistantAction(_previous: AssistantActionState, formData: FormData): Promise<AssistantActionState> {
  const nextKey = randomUUID();
  const parsed = parseFormRequest(formData);
  if (!parsed.success) return { ...initialAssistantActionState(nextKey), error: "The reviewed request is invalid. Review it again before running." };
  const confirmation = confirmationSchema.safeParse({ reviewDigest: field(formData, "reviewDigest"), reviewConfirmed: field(formData, "reviewConfirmed") });
  if (!confirmation.success) return { ...initialAssistantActionState(nextKey), error: "Review and confirm the exact provider payload before running it." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ...initialAssistantActionState(nextKey), error: "Sign in to use the assistant." };
  const prepared = await prepareAssistantPayload(supabase, user.id, parsed.data);
  if (prepared.error || !prepared.data) return { ...initialAssistantActionState(nextKey), error: prepared.error ?? "Could not validate the reviewed payload." };
  if (!matchesAssistantPayloadReview(confirmation.data.reviewDigest, prepared.data.digest)) {
    return { ...initialAssistantActionState(nextKey), error: "The selected data or assistant configuration changed after review. Review the request again." };
  }

  const recentSince = new Date(Date.now() - 30_000).toISOString();
  const { count, error: rateError } = await supabase.from("ai_agent_runs").select("id", { count: "exact", head: true })
    .eq("owner_id", user.id).eq("agent_key", "assistant").gte("created_at", recentSince);
  if (rateError || (count ?? 0) > 0) return { ...initialAssistantActionState(nextKey), error: "Please wait 30 seconds between assistant requests." };

  try {
    const result = await runConfigured({
      agent: "assistant",
      idempotencyKey: parsed.data.idempotencyKey,
      system: assistantSystemPrompt,
      input: prepared.data.input,
      outputSchema: assistantOutputSchema,
      expectedProvider: prepared.data.provider,
      expectedModel: prepared.data.model,
    });
    const { data: run } = await supabase.from("ai_agent_runs").select("id").eq("owner_id", user.id)
      .eq("agent_key", "assistant").eq("idempotency_key", parsed.data.idempotencyKey).maybeSingle();
    if (!run) return { ...initialAssistantActionState(nextKey), error: "The answer was generated, but its private run record could not be found." };
    revalidatePath("/analytics");
    return { answer: result.value.answer, runId: run.id, error: null, idempotencyKey: nextKey };
  } catch (error) {
    return { ...initialAssistantActionState(nextKey), error: gatewayError(error) };
  }
}

export async function saveAssistantArtifactAction(formData: FormData) {
  const parsed = saveSchema.safeParse({ runId: field(formData, "runId"), answer: field(formData, "answer") });
  if (!parsed.success) return { error: "The answer could not be saved." };
  const result = await createAiArtifact({ runId: parsed.data.runId, fileName: "assistant-answer.md", content: parsed.data.answer });
  if (result.error) return { error: result.error };
  revalidatePath("/analytics");
  return { error: null };
}
