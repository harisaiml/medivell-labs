import "server-only";
import { geminiProvider } from "./providers/gemini";
import { openAiProvider } from "./providers/openai";
import { assertModelCapability } from "./capabilities";
import { validateModelSelection } from "./routing";
import { AiGatewayError, type CompletionRequest, type StreamEvent } from "./types";

const providers = { openai: openAiProvider, gemini: geminiProvider } as const;

export function completeProvider<T>(request: CompletionRequest<T>) {
  validateModelSelection(request.provider, request.model);
  assertModelCapability(request.provider, request.model, "structured_output");
  if (request.maxOutputTokens < 1 || request.maxOutputTokens > 32768 || request.timeoutMs < 1000 || request.timeoutMs > 120000) {
    throw new AiGatewayError("invalid_request", "AI provider limits are outside the allowed range.");
  }
  return completeWithRetry(() => providers[request.provider].complete(request));
}

async function completeWithRetry<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof AiGatewayError) || !error.retryable || attempt >= 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250 + Math.floor(Math.random() * 251)));
    }
  }
}

export function streamProvider(request: Omit<CompletionRequest<unknown>, "outputSchema">): AsyncIterable<StreamEvent> {
  validateModelSelection(request.provider, request.model);
  assertModelCapability(request.provider, request.model, "streaming");
  if (request.maxOutputTokens < 1 || request.maxOutputTokens > 32768 || request.timeoutMs < 1000 || request.timeoutMs > 120000) {
    throw new AiGatewayError("invalid_request", "AI provider limits are outside the allowed range.");
  }
  return providers[request.provider].stream(request);
}
