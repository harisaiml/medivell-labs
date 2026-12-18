import "server-only";
import { createHash } from "node:crypto";
import { assertModelCapability } from "@/lib/ai/capabilities";
import { aiConfigDigest } from "@/lib/ai/configuration-digest";
import { validateAgentInput } from "@/lib/ai/agent-registry";
import { createClient } from "@/lib/supabase/server";
import { planningInputText, planningRequestSchema, planningSystemPrompt } from "./domain";

export async function preparePlanningPayload(value: unknown) {
  const parsed = planningRequestSchema.safeParse(value);
  if (!parsed.success) return { data: null, error: "Enter a goal and acknowledge the provider data notice." };
  if (!validateAgentInput("planning", { goal: parsed.data.goal, context: parsed.data.context }).success) return { data: null, error: "The planning request is invalid." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { data: null, error: "Sign in to review a planning request." };
  const { data: config, error: configError } = await supabase.from("ai_agent_configs")
    .select("provider,model_id,enabled,max_run_cost_usd,max_input_tokens,max_output_tokens,timeout_ms,pricing_input_micros_per_million,pricing_cached_input_micros_per_million,pricing_output_micros_per_million,pricing_effective_on,pricing_source_url")
    .eq("owner_id", user.id).eq("agent_key", "planning").maybeSingle();
  if (configError || !config?.enabled) return { data: null, error: "Enable and price the Planning slot in AI settings first." };
  try { assertModelCapability(config.provider, config.model_id, "structured_output"); }
  catch { return { data: null, error: "Choose a verified structured-output model in AI settings first." }; }

  let project: { name: string; status: string; startsOn: string | null; dueOn: string | null; milestones: Array<{ title: string; dueOn: string | null; completed: boolean }>; tasks: Array<{ title: string; status: string; priority: string; dueOn: string | null }> } | null = null;
  if (parsed.data.projectId) {
    const { data: selected, error } = await supabase.from("projects").select("id,name,status,starts_on,due_on")
      .eq("id", parsed.data.projectId).eq("owner_id", user.id).in("status", ["planning", "active", "on_hold"]).maybeSingle();
    if (error || !selected) return { data: null, error: "The selected project is unavailable. Choose another project and review again." };
    const [milestones, tasks] = await Promise.all([
      supabase.from("project_milestones").select("title,due_on,completed_at,created_at").eq("owner_id", user.id).eq("project_id", selected.id).order("due_on", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true }).limit(30),
      supabase.from("tasks").select("title,status,priority,due_on,created_at").eq("owner_id", user.id).eq("project_id", selected.id).order("due_on", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true }).limit(50),
    ]);
    if (milestones.error || tasks.error) return { data: null, error: "Could not prepare the selected project summary." };
    project = {
      name: selected.name, status: selected.status, startsOn: selected.starts_on, dueOn: selected.due_on,
      milestones: (milestones.data ?? []).map((item) => ({ title: item.title, dueOn: item.due_on, completed: item.completed_at !== null })),
      tasks: (tasks.data ?? []).map((item) => ({ title: item.title, status: item.status, priority: item.priority, dueOn: item.due_on })),
    };
  }
  const input = planningInputText({ goal: parsed.data.goal, context: parsed.data.context, project });
  const system = planningSystemPrompt;
  if (system.length + input.length > config.max_input_tokens * 4) return { data: null, error: "The request exceeds the configured input limit. Remove project context, shorten the goal/context, or raise the token limit in Settings." };
  const settingsDigest = aiConfigDigest(config);
  const digest = createHash("sha256").update(JSON.stringify({ input, system, provider: config.provider, model: config.model_id, settingsDigest, projectId: parsed.data.projectId })).digest("hex");
  return {
    data: {
      goal: parsed.data.goal, context: parsed.data.context, projectId: parsed.data.projectId, project,
      idempotencyKey: parsed.data.idempotencyKey, input, system, provider: config.provider, model: config.model_id,
      maxRunCostUsd: config.max_run_cost_usd, maxInputTokens: config.max_input_tokens, maxOutputTokens: config.max_output_tokens,
      timeoutMs: config.timeout_ms, settingsDigest, digest,
    },
    error: null,
  };
}
