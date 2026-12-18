import type { z } from "zod";

export type AiProviderId = "openai" | "gemini";
export type AiAgentKey = "research" | "planning" | "lead_discovery" | "assistant";
export type AiCapability = "text" | "structured_output" | "tools" | "streaming" | "web_search";
export type AiUsage = {
  inputTokens: number | null;
  outputTokens: number | null;
  cachedInputTokens: number | null;
  reasoningTokens: number | null;
};
export type AiErrorCode = "configuration" | "invalid_request" | "rate_limited" | "quota" | "timeout" | "refusal" | "incomplete" | "provider";
export class AiGatewayError extends Error {
  constructor(readonly code: AiErrorCode, message: string, readonly retryable = false) {
    super(message);
    this.name = "AiGatewayError";
  }
}

export type CompletionRequest<T> = {
  provider: AiProviderId;
  model: string;
  system: string;
  input: string;
  outputSchema: z.ZodType<T>;
  maxOutputTokens: number;
  timeoutMs: number;
  signal?: AbortSignal;
};
export type CompletionResult<T> = {
  value: T;
  provider: AiProviderId;
  model: string;
  requestId: string | null;
  usage: AiUsage;
};
export type StreamEvent =
  | { type: "text.delta"; text: string }
  | { type: "usage.final"; usage: AiUsage; requestId: string | null }
  | { type: "completed" };

export interface AiProvider {
  complete<T>(request: CompletionRequest<T>): Promise<CompletionResult<T>>;
  stream(request: Omit<CompletionRequest<unknown>, "outputSchema">): AsyncIterable<StreamEvent>;
}
