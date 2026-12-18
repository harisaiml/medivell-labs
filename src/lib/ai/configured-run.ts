import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { completeProvider, streamProvider } from "./provider-call";
import { estimateCostMicros, pricingSchema, type AiPrice } from "./pricing";
import { AiGatewayError, type AiAgentKey, type AiProviderId, type StreamEvent } from "./types";
import { aiConfigDigest } from "./configuration-digest";

const requestSchema = z.object({
  agent: z.enum(["research", "planning", "lead_discovery", "assistant"]),
  idempotencyKey: z.string().min(1).max(160),
  system: z.string().min(1).max(12000),
  input: z.string().min(1).max(200000),
  expectedProvider: z.enum(["openai", "gemini"]).optional(),
  expectedModel: z.string().min(1).max(120).optional(),
  expectedSettingsDigest: z.string().regex(/^[a-f0-9]{64}$/).optional(),
}).strict();

type AiRun = NonNullable<Awaited<ReturnType<typeof loadRun>>["run"]>;

function pricingFromRun(run: AiRun) {
  return pricingSchema.parse({
    model: run.model_id,
    inputMicrosPerMillion: run.pricing_input_micros_per_million,
    cachedInputMicrosPerMillion: run.pricing_cached_input_micros_per_million ?? undefined,
    outputMicrosPerMillion: run.pricing_output_micros_per_million,
    effectiveOn: run.pricing_effective_on,
    sourceUrl: run.pricing_source_url,
  });
}

async function loadRun(supabase: Awaited<ReturnType<typeof createClient>>, agent: AiAgentKey, idempotencyKey: string) {
  const { data, error } = await supabase.rpc("start_ai_run", {
    p_agent_key: agent,
    p_idempotency_key: idempotencyKey,
  });
  return { run: data?.[0] ?? null, error };
}

export async function runConfigured<T>(request: z.infer<typeof requestSchema> & { outputSchema: z.ZodType<T>; signal?: AbortSignal }) {
  const { signal, ...input } = request;
  const parsed = requestSchema.parse(input);
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new AiGatewayError("configuration", "An authenticated owner session is required.");

  const { run, error: runError } = await loadRun(supabase, parsed.agent as AiAgentKey, parsed.idempotencyKey);
  if (runError || !run) throw new AiGatewayError("configuration", "Enable and configure this AI task before running it.");
  if ((parsed.expectedProvider && run.provider !== parsed.expectedProvider) || (parsed.expectedModel && run.model_id !== parsed.expectedModel)) {
    await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "configuration" });
    throw new AiGatewayError("configuration", "AI settings changed after review. Review the request again before running it.");
  }
  if (parsed.expectedSettingsDigest && aiConfigDigest(run) !== parsed.expectedSettingsDigest) {
    await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "configuration" });
    throw new AiGatewayError("configuration", "AI settings changed after review. Review the request again before running it.");
  }
  let pricing: AiPrice;
  try { pricing = pricingFromRun(run); }
  catch { await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "configuration" }); throw new AiGatewayError("configuration", "Save valid model pricing before running this task."); }
  if (parsed.system.length + parsed.input.length > run.max_input_tokens * 4) {
    await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "invalid_request" });
    throw new AiGatewayError("invalid_request", "The task input exceeds the configured size limit.");
  }

  const { data: reservationId, error: reserveError } = await supabase.rpc("reserve_ai_budget", {
    p_run_id: run.run_id,
    p_reserved_usd: run.max_run_cost_usd,
  });
  if (reserveError || !reservationId) {
    await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "quota" });
    throw new AiGatewayError("quota", "The AI task exceeds its configured spend limit.");
  }

  let settled = false;
  try {
    const result = await completeProvider({
      provider: run.provider as AiProviderId,
      model: run.model_id,
      system: parsed.system,
      input: parsed.input,
      outputSchema: request.outputSchema,
      maxOutputTokens: run.max_output_tokens,
      timeoutMs: run.timeout_ms,
      signal,
    });
    const costMicros = result.usage.inputTokens === null && result.usage.outputTokens === null
      ? run.max_run_cost_usd * 1_000_000
      : estimateCostMicros(result.usage, pricing);
    const { error: settleError } = await supabase.rpc("settle_ai_budget", {
      p_reservation_id: reservationId,
      p_provider: result.provider,
      p_model_id: result.model,
      p_attempt: 1,
      p_provider_request_id: result.requestId,
      p_input_tokens: result.usage.inputTokens,
      p_output_tokens: result.usage.outputTokens,
      p_cached_input_tokens: result.usage.cachedInputTokens,
      p_reasoning_tokens: result.usage.reasoningTokens,
      p_cost_usd: Math.min(costMicros / 1_000_000, run.max_run_cost_usd),
      p_pricing_snapshot: { ...pricing, version: 1 },
      p_cost_is_estimate: true,
    });
    if (settleError) throw new AiGatewayError("provider", "The result was generated but usage could not be recorded.");
    settled = true;
    const { error: finishError } = await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "succeeded" });
    if (finishError) throw new AiGatewayError("provider", "The result was generated but run status could not be recorded.");
    return result;
  } catch (error) {
    if (!settled) {
      await supabase.rpc("release_ai_budget", { p_reservation_id: reservationId });
      await supabase.rpc("finish_ai_run", {
        p_run_id: run.run_id,
        p_status: signal?.aborted ? "cancelled" : "failed",
        p_error_code: error instanceof AiGatewayError ? error.code : "provider",
      });
    }
    throw error;
  }
}

export async function* runConfiguredStream(request: z.infer<typeof requestSchema> & { signal?: AbortSignal }): AsyncGenerator<StreamEvent> {
  const { signal, ...input } = request;
  const parsed = requestSchema.parse(input);
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new AiGatewayError("configuration", "An authenticated owner session is required.");

  const { run, error: runError } = await loadRun(supabase, parsed.agent as AiAgentKey, parsed.idempotencyKey);
  if (runError || !run) throw new AiGatewayError("configuration", "Enable and configure this AI task before running it.");
  let pricing: AiPrice;
  try { pricing = pricingFromRun(run); }
  catch { await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "configuration" }); throw new AiGatewayError("configuration", "Save valid model pricing before running this task."); }
  if (parsed.system.length + parsed.input.length > run.max_input_tokens * 4) {
    await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "invalid_request" });
    throw new AiGatewayError("invalid_request", "The task input exceeds the configured size limit.");
  }

  const { data: reservationId, error: reserveError } = await supabase.rpc("reserve_ai_budget", {
    p_run_id: run.run_id,
    p_reserved_usd: run.max_run_cost_usd,
  });
  if (reserveError || !reservationId) {
    await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "failed", p_error_code: "quota" });
    throw new AiGatewayError("quota", "The AI task exceeds its configured spend limit.");
  }

  let finalUsage: import("./types").AiUsage | null = null;
  let providerRequestId: string | null = null;
  let completed = false;
  let settled = false;
  let failed = false;
  try {
    for await (const event of streamProvider({
      provider: run.provider as AiProviderId,
      model: run.model_id,
      system: parsed.system,
      input: parsed.input,
      maxOutputTokens: run.max_output_tokens,
      timeoutMs: run.timeout_ms,
      signal,
    })) {
      if (event.type === "text.delta") yield event;
      if (event.type === "usage.final") {
        finalUsage = event.usage;
        providerRequestId = event.requestId;
      }
      if (event.type === "completed") completed = true;
    }
    if (!completed) throw new AiGatewayError("incomplete", "The AI stream ended before completion.");
    const costMicros = finalUsage ? estimateCostMicros(finalUsage, pricing) : run.max_run_cost_usd * 1_000_000;
    const { error: settleError } = await supabase.rpc("settle_ai_budget", {
      p_reservation_id: reservationId,
      p_provider: run.provider,
      p_model_id: run.model_id,
      p_attempt: 1,
      p_provider_request_id: providerRequestId,
      p_input_tokens: finalUsage?.inputTokens ?? null,
      p_output_tokens: finalUsage?.outputTokens ?? null,
      p_cached_input_tokens: finalUsage?.cachedInputTokens ?? null,
      p_reasoning_tokens: finalUsage?.reasoningTokens ?? null,
      p_cost_usd: finalUsage ? costMicros / 1_000_000 : run.max_run_cost_usd,
      p_pricing_snapshot: { ...pricing, version: 1 },
      p_cost_is_estimate: true,
    });
    if (settleError) throw new AiGatewayError("provider", "The stream completed but usage could not be recorded.");
    settled = true;
    const { error: finishError } = await supabase.rpc("finish_ai_run", { p_run_id: run.run_id, p_status: "succeeded" });
    if (finishError) throw new AiGatewayError("provider", "The stream completed but run status could not be recorded.");
    if (finalUsage) yield { type: "usage.final", usage: finalUsage, requestId: providerRequestId };
    yield { type: "completed" };
  } catch (error) {
    failed = true;
    if (error instanceof AiGatewayError) throw error;
    throw new AiGatewayError("provider", "The AI stream failed.", true);
  } finally {
    if (!settled) {
      await supabase.rpc("release_ai_budget", { p_reservation_id: reservationId });
      await supabase.rpc("finish_ai_run", {
        p_run_id: run.run_id,
        p_status: signal?.aborted || (!completed && !failed) ? "cancelled" : "failed",
        p_error_code: signal?.aborted ? "cancelled" : failed ? "provider" : "cancelled",
      });
    }
  }
}
