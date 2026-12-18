import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { assistantLeadRecordSchema, assistantProjectRecordSchema, buildAssistantContext } from "./lead-context";
import { assistantSystemPrompt } from "./contract";
import { createAssistantPayloadReview } from "./payload-review";
import type { parseAssistantRequest } from "./contract";

type ParsedRequest = Extract<ReturnType<typeof parseAssistantRequest>, { success: true }>["data"];

export async function prepareAssistantPayload(supabase: SupabaseClient<Database>, ownerId: string, request: ParsedRequest) {
  const [configResult, leadsResult, projectsResult] = await Promise.all([
    supabase.from("ai_agent_configs").select("provider, model_id, enabled").eq("owner_id", ownerId).eq("agent_key", "assistant").maybeSingle(),
    request.leadIds.length ? supabase.from("leads").select("company_name, website, industry, country, lead_source, services_required, status").eq("owner_id", ownerId).is("deleted_at", null).in("id", request.leadIds) : Promise.resolve({ data: [], error: null }),
    request.projectIds.length ? supabase.from("projects").select("id, status, starts_on, due_on").eq("owner_id", ownerId).in("id", request.projectIds) : Promise.resolve({ data: [], error: null }),
  ]);

  if (configResult.error || !configResult.data?.enabled) return { data: null, error: "Enable an assistant model in AI settings before reviewing a request." };
  if (leadsResult.error || !leadsResult.data || leadsResult.data.length !== request.leadIds.length) return { data: null, error: "One or more selected leads could not be loaded for your account." };
  if (projectsResult.error || !projectsResult.data || projectsResult.data.length !== request.projectIds.length) return { data: null, error: "One or more selected projects could not be loaded for your account." };

  const leads = assistantLeadRecordSchema.array().safeParse(leadsResult.data);
  const rawProjects = projectsResult.data;
  const projects = assistantProjectRecordSchema.array().safeParse(rawProjects);
  if (!leads.success) return { data: null, error: "The selected CRM records could not be prepared safely." };
  if (!projects.success) return { data: null, error: "The selected projects could not be prepared safely." };
  const projectsById = new Map(projects.data.map((project) => [project.id, project]));
  const orderedProjects = request.projectIds.map((id) => projectsById.get(id)).filter((project): project is (typeof projects.data)[number] => Boolean(project));
  if (orderedProjects.length !== request.projectIds.length) return { data: null, error: "One or more selected projects could not be loaded for your account." };

  const context = buildAssistantContext(request.context, leads.data, orderedProjects);
  if (!context) return { data: null, error: "The combined context is too large. Select fewer records or shorten the context." };
  const review = createAssistantPayloadReview({ provider: configResult.data.provider, model: configResult.data.model_id, system: assistantSystemPrompt, question: request.question, context });
  return {
    data: {
      provider: configResult.data.provider,
      model: configResult.data.model_id,
      system: assistantSystemPrompt,
      question: request.question,
      context,
      input: review.input,
      digest: review.digest,
      idempotencyKey: request.idempotencyKey,
      leadIds: request.leadIds,
      projectIds: request.projectIds,
    },
    error: null,
  };
}
