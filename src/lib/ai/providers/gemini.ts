import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { getAiEnv } from "../env";
import { AiGatewayError, type AiProvider, type CompletionRequest } from "../types";

function client() {
  const key = getAiEnv().geminiApiKey;
  if (!key) throw new AiGatewayError("configuration", "Gemini is not configured.");
  return new GoogleGenAI({ apiKey: key });
}

export const geminiProvider: AiProvider = {
  async complete<T>(request: CompletionRequest<T>) {
    try {
      const response = await client().models.generateContent({
        model: request.model,
        contents: `${request.system}\n\n${request.input}`,
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(request.outputSchema),
          maxOutputTokens: request.maxOutputTokens,
          abortSignal: request.signal ? AbortSignal.any([AbortSignal.timeout(request.timeoutMs), request.signal]) : AbortSignal.timeout(request.timeoutMs),
        },
      });
      if (!response.text) throw new AiGatewayError("incomplete", "The provider returned no structured output.");
      const usage = response.usageMetadata;
      return {
        value: request.outputSchema.parse(JSON.parse(response.text)) as T,
        provider: "gemini" as const,
        model: request.model,
        requestId: response.responseId ?? null,
        usage: {
          inputTokens: usage?.promptTokenCount ?? null,
          outputTokens: usage?.candidatesTokenCount ?? null,
          cachedInputTokens: usage?.cachedContentTokenCount ?? null,
          reasoningTokens: usage?.thoughtsTokenCount ?? null,
        },
      };
    } catch (error) {
      if (error instanceof AiGatewayError) throw error;
      if (error instanceof z.ZodError || error instanceof SyntaxError) throw new AiGatewayError("incomplete", "The provider output did not match the required schema.");
      const status = typeof error === "object" && error !== null && "status" in error && typeof error.status === "number" ? error.status : null;
      if (status === 429) throw new AiGatewayError("rate_limited", "The AI provider rate limit was reached.", true);
      if (status === 408 || (status !== null && status >= 500)) throw new AiGatewayError("provider", "The AI provider is temporarily unavailable.", true);
      if (status === 401 || status === 403) throw new AiGatewayError("configuration", "The AI provider rejected its credentials.");
      throw new AiGatewayError("provider", "The AI provider request failed.");
    }
  },
  async *stream(request: Omit<CompletionRequest<unknown>, "outputSchema">) {
    try {
      const stream = await client().models.generateContentStream({
        model: request.model,
        contents: `${request.system}\n\n${request.input}`,
        config: { maxOutputTokens: request.maxOutputTokens, abortSignal: request.signal ? AbortSignal.any([AbortSignal.timeout(request.timeoutMs), request.signal]) : AbortSignal.timeout(request.timeoutMs) },
      });
      let response = null;
      for await (const chunk of stream) {
        response = chunk;
        if (chunk.text) yield { type: "text.delta", text: chunk.text };
      }
      yield {
        type: "usage.final",
        requestId: response?.responseId ?? null,
        usage: {
          inputTokens: response?.usageMetadata?.promptTokenCount ?? null,
          outputTokens: response?.usageMetadata?.candidatesTokenCount ?? null,
          cachedInputTokens: response?.usageMetadata?.cachedContentTokenCount ?? null,
          reasoningTokens: response?.usageMetadata?.thoughtsTokenCount ?? null,
        },
      };
      yield { type: "completed" };
    } catch {
      throw new AiGatewayError("provider", "The AI provider stream failed.", true);
    }
  },
};
