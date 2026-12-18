import "server-only";
import OpenAI from "openai";
import { z } from "zod";
import { getAiEnv } from "../env";
import { AiGatewayError, type AiProvider, type CompletionRequest } from "../types";
import { normalizeResearchSources, researchReportSchema } from "../../../features/research/domain";
import { leadDiscoveryOutputSchema } from "../../../features/lead-discovery/domain";

function client() {
  const key = getAiEnv().openAiApiKey;
  if (!key) throw new AiGatewayError("configuration", "OpenAI is not configured.");
  return new OpenAI({ apiKey: key, maxRetries: 0 });
}

export const openAiProvider: AiProvider = {
  async complete<T>(request: CompletionRequest<T>) {
    const abort = AbortSignal.timeout(request.timeoutMs);
    const signal = request.signal ? AbortSignal.any([abort, request.signal]) : abort;
    try {
      const response = await client().responses.create({
        model: request.model,
        instructions: request.system,
        input: request.input,
        max_output_tokens: request.maxOutputTokens,
        text: { format: { type: "json_schema", name: "agencyos_output", strict: true, schema: z.toJSONSchema(request.outputSchema) as Record<string, unknown> } },
      }, { signal });
      const raw = response.output_text;
      if (!raw) throw new AiGatewayError("incomplete", "The provider returned no structured output.");
      return {
        value: request.outputSchema.parse(JSON.parse(raw)) as T,
        provider: "openai" as const,
        model: response.model,
        requestId: response.id,
        usage: {
          inputTokens: response.usage?.input_tokens ?? null,
          outputTokens: response.usage?.output_tokens ?? null,
          cachedInputTokens: response.usage?.input_tokens_details?.cached_tokens ?? null,
          reasoningTokens: response.usage?.output_tokens_details?.reasoning_tokens ?? null,
        },
      };
    } catch (error) {
      if (error instanceof AiGatewayError) throw error;
      if (error instanceof z.ZodError || error instanceof SyntaxError) throw new AiGatewayError("incomplete", "The provider output did not match the required schema.");
      if (error instanceof OpenAI.APIError) {
        if (error.status === 429) throw new AiGatewayError("rate_limited", "The AI provider rate limit was reached.", true);
        if (error.status === 401 || error.status === 403) throw new AiGatewayError("configuration", "The AI provider rejected its credentials.");
        if (error.status === 408 || error.status >= 500) throw new AiGatewayError("provider", "The AI provider is temporarily unavailable.", true);
      }
      throw new AiGatewayError("provider", "The AI provider request failed.");
    }
  },
  async *stream(request: Omit<CompletionRequest<unknown>, "outputSchema">) {
    const abort = AbortSignal.timeout(request.timeoutMs);
    const signal = request.signal ? AbortSignal.any([abort, request.signal]) : abort;
    try {
      const stream = await client().responses.create({ model: request.model, instructions: request.system, input: request.input, stream: true, max_output_tokens: request.maxOutputTokens }, { signal });
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") yield { type: "text.delta", text: event.delta };
        if (event.type === "response.completed") {
          yield {
            type: "usage.final",
            requestId: event.response.id,
            usage: {
              inputTokens: event.response.usage?.input_tokens ?? null,
              outputTokens: event.response.usage?.output_tokens ?? null,
              cachedInputTokens: event.response.usage?.input_tokens_details?.cached_tokens ?? null,
              reasoningTokens: event.response.usage?.output_tokens_details?.reasoning_tokens ?? null,
            },
          };
          yield { type: "completed" };
        }
      }
    } catch {
      throw new AiGatewayError("provider", "The AI provider stream failed.", true);
    }
  },
};

export async function completeOpenAiResearch(request: { model: string; system: string; input: string; maxOutputTokens: number; timeoutMs: number; allowedDomains: string[]; signal?: AbortSignal }) {
  const abort = AbortSignal.timeout(request.timeoutMs);
  const signal = request.signal ? AbortSignal.any([abort, request.signal]) : abort;
  try {
    const response = await client().responses.create({
      model: request.model,
      instructions: request.system,
      input: request.input,
      max_output_tokens: request.maxOutputTokens,
      max_tool_calls: 3,
      tool_choice: "required",
      tools: [{ type: "web_search", search_context_size: "low", ...(request.allowedDomains.length ? { filters: { allowed_domains: request.allowedDomains } } : {}) }],
    }, { signal });
    if (response.status !== "completed" || !response.output_text?.trim()) throw new AiGatewayError("incomplete", "The provider returned no complete research report.");
    const searchCalls = response.output.filter((item) => item.type === "web_search_call").length;
    if (searchCalls < 1 || searchCalls > 3) throw new AiGatewayError("incomplete", "The provider did not return a valid bounded search result.");
    const annotations = response.output.flatMap((item) => item.type === "message" ? item.content.flatMap((part) => part.type === "output_text" ? part.annotations : []) : []);
    const value = researchReportSchema.parse({
      report: response.output_text,
      sources: normalizeResearchSources(annotations, new Date().toISOString().slice(0, 10)),
      searchCalls,
    });
    return {
      value,
      provider: "openai" as const,
      model: response.model,
      requestId: response.id,
      usage: {
        inputTokens: response.usage?.input_tokens ?? null,
        outputTokens: response.usage?.output_tokens ?? null,
        cachedInputTokens: response.usage?.input_tokens_details?.cached_tokens ?? null,
        reasoningTokens: response.usage?.output_tokens_details?.reasoning_tokens ?? null,
      },
    };
  } catch (error) {
    if (error instanceof AiGatewayError) throw error;
    if (error instanceof z.ZodError) throw new AiGatewayError("incomplete", "The provider research response was invalid.");
    if (error instanceof OpenAI.APIError) {
      if (error.status === 429) throw new AiGatewayError("rate_limited", "The AI provider rate limit was reached.");
      if (error.status === 401 || error.status === 403) throw new AiGatewayError("configuration", "The AI provider rejected its credentials.");
      if (error.status === 408 || error.status >= 500) throw new AiGatewayError("provider", "The AI provider is temporarily unavailable.");
    }
    throw new AiGatewayError("provider", "The AI research request failed.");
  }
}

export async function completeOpenAiLeadDiscovery(request: { model: string; system: string; input: string; maxOutputTokens: number; timeoutMs: number; allowedDomains: string[]; signal?: AbortSignal }) {
  const abort = AbortSignal.timeout(request.timeoutMs);
  const signal = request.signal ? AbortSignal.any([abort, request.signal]) : abort;
  try {
    const response = await client().responses.create({
      model: request.model,
      instructions: request.system,
      input: request.input,
      max_output_tokens: request.maxOutputTokens,
      max_tool_calls: 3,
      tool_choice: "required",
      tools: [{ type: "web_search", search_context_size: "low", ...(request.allowedDomains.length ? { filters: { allowed_domains: request.allowedDomains } } : {}) }],
      text: { format: { type: "json_schema", name: "lead_discovery_candidates", strict: true, schema: z.toJSONSchema(leadDiscoveryOutputSchema) as Record<string, unknown> } },
    }, { signal });
    if (response.status !== "completed" || !response.output_text?.trim()) throw new AiGatewayError("incomplete", "The provider returned no complete lead discovery result.");
    const searchCalls = response.output.filter((item) => item.type === "web_search_call").length;
    if (searchCalls < 1 || searchCalls > 3) throw new AiGatewayError("incomplete", "The provider did not return a valid bounded search result.");
    const annotations = response.output.flatMap((item) => item.type === "message" ? item.content.flatMap((part) => part.type === "output_text" ? part.annotations : []) : []);
    const sources = normalizeResearchSources(annotations, new Date().toISOString().slice(0, 10));
    const value = leadDiscoveryOutputSchema.parse(JSON.parse(response.output_text));
    const sourceUrls = new Set(sources.map((source) => source.url));
    if (value.candidates.some((candidate) => !sourceUrls.has(new URL(candidate.evidenceUrl).toString()))) throw new AiGatewayError("incomplete", "A candidate did not include a matching public citation.");
    return {
      value: { ...value, sources, searchCalls },
      provider: "openai" as const,
      model: response.model,
      requestId: response.id,
      usage: {
        inputTokens: response.usage?.input_tokens ?? null,
        outputTokens: response.usage?.output_tokens ?? null,
        cachedInputTokens: response.usage?.input_tokens_details?.cached_tokens ?? null,
        reasoningTokens: response.usage?.output_tokens_details?.reasoning_tokens ?? null,
      },
    };
  } catch (error) {
    if (error instanceof AiGatewayError) throw error;
    if (error instanceof z.ZodError || error instanceof SyntaxError) throw new AiGatewayError("incomplete", "The provider lead discovery response was invalid.");
    if (error instanceof OpenAI.APIError) {
      if (error.status === 429) throw new AiGatewayError("rate_limited", "The AI provider rate limit was reached.");
      if (error.status === 401 || error.status === 403) throw new AiGatewayError("configuration", "The AI provider rejected its credentials.");
      if (error.status === 408 || error.status >= 500) throw new AiGatewayError("provider", "The AI provider is temporarily unavailable.");
    }
    throw new AiGatewayError("provider", "The AI lead discovery request failed.");
  }
}
