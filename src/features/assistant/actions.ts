"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { AiGatewayError, runConfigured } from "@/lib/ai";
import { createAiArtifact } from "@/lib/ai/artifacts";
import { createClient } from "@/lib/supabase/server";
import { assistantOutputSchema, assistantSystemPrompt, parseAssistantRequest } from "./contract";
import { assistantLeadRecordSchema, buildAssistantContext } from "./lead-context";
import { z } from "zod";
const saveSchema = z.object({ runId: z.string().uuid(), answer: z.string().trim().min(1).max(12000) }).strict();

export type AssistantActionState = { answer: string | null; runId: string | null; error: string | null; idempotencyKey: string };
function initialAssistantActionState(idempotencyKey: string): AssistantActionState {
  return { answer: null, runId: null, error: null, idempotencyKey };
}

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function gatewayError(error: unknown) {
  if (!(error instanceof AiGatewayError)) return "The assistant could not complete this request. Check AI settings and try again.";
  if (error.code === "quota") return "This request exceeds a configured AI spend limit.";
  if (error.code === "configuration") return "Enable a verified assistant model and save its pricing in AI settings first.";
  if (error.code === "invalid_request") return "The request is too large. Shorten the question or context and try again.";
  return "The assistant could not complete this request. Check AI settings and try again.";
}

export async function runAssistantAction(_previous: AssistantActionState, formData: FormData): Promise<AssistantActionState> {
  const nextKey = randomUUID();
  const parsed = parseAssistantRequest({
    question: field(formData, "question"), context: field(formData, "context"), leadIds: formData.getAll("leadIds"),
    providerNotice: field(formData, "providerNotice"), idempotencyKey: field(formData, "idempotencyKey"),
  });
  if (!parsed.success) return { ...initialAssistantActionState(nextKey), error: "Enter a question and acknowledge the provider data notice." };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ...initialAssistantActionState(nextKey), error: "Sign in to use the assistant.", answer: null, runId: null };

  let context = parsed.data.context;
  if (parsed.data.leadIds.length) {
    const { data: leads, error: leadsError } = await supabase.from("leads")
      .select("company_name, website, industry, country, lead_source, services_required, status")
      .eq("owner_id", user.id).is("deleted_at", null).in("id", parsed.data.leadIds);
    if (leadsError || !leads || leads.length !== parsed.data.leadIds.length) {
      return { ...initialAssistantActionState(nextKey), error: "One or more selected leads could not be loaded for your account." };
    }
    const safeLeads = z.array(assistantLeadRecordSchema).safeParse(leads);
    if (!safeLeads.success) return { ...initialAssistantActionState(nextKey), error: "The selected CRM records could not be prepared safely." };
    const boundedContext = buildAssistantContext(parsed.data.context, safeLeads.data);
    if (!boundedContext) return { ...initialAssistantActionState(nextKey), error: "The combined context is too large. Select fewer leads or shorten the context." };
    context = boundedContext;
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
      input: JSON.stringify({ question: parsed.data.question, context }),
      outputSchema: assistantOutputSchema,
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
