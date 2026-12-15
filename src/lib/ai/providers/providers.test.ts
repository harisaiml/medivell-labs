import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const sdk = vi.hoisted(() => ({ openAiCreate: vi.fn(), geminiGenerate: vi.fn(), geminiStream: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("openai", () => {
  class MockOpenAI {
    static APIError = class extends Error { status = 500; };
    responses = { create: sdk.openAiCreate };
    constructor() {}
  }
  return { default: MockOpenAI };
});
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: sdk.geminiGenerate, generateContentStream: sdk.geminiStream };
    constructor() {}
  },
}));

import { geminiProvider } from "./gemini";
import { openAiProvider } from "./openai";

const request = {
  model: "gpt-6.3-astra",
  system: "Return valid structured data.",
  input: "Say hello.",
  outputSchema: z.object({ answer: z.string() }).strict(),
  maxOutputTokens: 100,
  timeoutMs: 10_000,
};

describe("provider adapter contracts", () => {
  beforeEach(() => {
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.clearAllMocks();
  });

  it("maps OpenAI Responses API structured output and usage", async () => {
    sdk.openAiCreate.mockResolvedValue({
      output_text: '{"answer":"hello"}', model: request.model, id: "resp_test",
      usage: { input_tokens: 12, output_tokens: 4, input_tokens_details: { cached_tokens: 2 }, output_tokens_details: { reasoning_tokens: 1 } },
    });
    const result = await openAiProvider.complete({ ...request, provider: "openai" });
    expect(result.value).toEqual({ answer: "hello" });
    expect(result.requestId).toBe("resp_test");
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 4, cachedInputTokens: 2, reasoningTokens: 1 });
  });

  it("maps Gemini structured output and token usage", async () => {
    sdk.geminiGenerate.mockResolvedValue({
      text: '{"answer":"hello"}', responseId: "gemini_test",
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 4, cachedContentTokenCount: 2, thoughtsTokenCount: 1 },
    });
    const result = await geminiProvider.complete({ ...request, provider: "gemini", model: "gemini-4-carbon" });
    expect(result.value).toEqual({ answer: "hello" });
    expect(result.requestId).toBe("gemini_test");
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 4, cachedInputTokens: 2, reasoningTokens: 1 });
  });
});
