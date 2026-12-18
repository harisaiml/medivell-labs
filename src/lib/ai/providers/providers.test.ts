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
import { completeOpenAiLeadDiscovery, completeOpenAiResearch, openAiProvider } from "./openai";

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

  it("uses only bounded hosted web search and normalizes HTTPS citations", async () => {
    sdk.openAiCreate.mockResolvedValue({
      status: "completed", output_text: "A sourced finding.", model: request.model, id: "resp_research",
      output: [
        { type: "web_search_call" },
        { type: "message", content: [{ type: "output_text", text: "A sourced finding.", annotations: [
          { type: "url_citation", url: "https://example.org/report", title: "Report", start_index: 0, end_index: 1 },
          { type: "url_citation", url: "javascript:alert(1)", title: "Unsafe", start_index: 0, end_index: 1 },
        ] }] },
      ],
      usage: { input_tokens: 22, output_tokens: 8, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } },
    });
    const result = await completeOpenAiResearch({ model: request.model, system: "Research safely", input: "Public question", maxOutputTokens: 80, timeoutMs: 10_000, allowedDomains: ["example.org"] });
    expect(sdk.openAiCreate).toHaveBeenCalledWith(expect.objectContaining({
      max_tool_calls: 3, tool_choice: "required", tools: [{ type: "web_search", search_context_size: "low", filters: { allowed_domains: ["example.org"] } }],
    }), expect.any(Object));
    expect(result.value.sources).toHaveLength(1);
    expect(result.value.sources[0]?.url).toBe("https://example.org/report");
    expect(result.value.searchCalls).toBe(1);
  });

  it("rejects research responses that did not invoke search", async () => {
    sdk.openAiCreate.mockResolvedValue({ status: "completed", output_text: "Answer", model: request.model, id: "resp_empty", output: [] });
    await expect(completeOpenAiResearch({ model: request.model, system: "Research", input: "Question", maxOutputTokens: 80, timeoutMs: 10_000, allowedDomains: [] })).rejects.toThrow("valid bounded search result");
  });

  it("requires bounded web search, structured business results, and matching HTTPS evidence", async () => {
    const candidate = { companyName: "Northstar Health", website: "https://northstar.example/", industry: "healthcare", country: "Pakistan", location: "Lahore", servicesRequired: ["automation"], qualification: "Official company pages describe a regional health network that may need workflow improvements.", evidenceSummary: "The official service page describes health network operations.", evidenceUrl: "https://northstar.example/services", confidence: "medium" };
    sdk.openAiCreate.mockResolvedValue({
      status: "completed", output_text: JSON.stringify({ candidates: [candidate] }), model: request.model, id: "resp_leads",
      output: [
        { type: "web_search_call" },
        { type: "message", content: [{ type: "output_text", text: JSON.stringify({ candidates: [candidate] }), annotations: [{ type: "url_citation", url: candidate.evidenceUrl, title: "Northstar services" }] }] },
      ],
      usage: { input_tokens: 30, output_tokens: 18 },
    });
    const result = await completeOpenAiLeadDiscovery({ model: request.model, system: "Discover only public businesses.", input: "Healthcare in Lahore", maxOutputTokens: 120, timeoutMs: 10_000, allowedDomains: ["northstar.example"] });
    expect(sdk.openAiCreate).toHaveBeenCalledWith(expect.objectContaining({
      max_tool_calls: 3, tool_choice: "required",
      tools: [{ type: "web_search", search_context_size: "low", filters: { allowed_domains: ["northstar.example"] } }],
      text: expect.objectContaining({ format: expect.objectContaining({ type: "json_schema", name: "lead_discovery_candidates", strict: true }) }),
    }), expect.any(Object));
    expect(result.value.candidates).toHaveLength(1);
    expect(result.value.sources[0]?.url).toBe(candidate.evidenceUrl);
    expect(result.value.searchCalls).toBe(1);
  });

  it("rejects lead candidates without a matching citation annotation", async () => {
    const candidate = { companyName: "Northstar Health", website: null, industry: "healthcare", country: "", location: "", servicesRequired: [], qualification: "A public industry page indicates this business serves healthcare customers.", evidenceSummary: "The page describes healthcare customer services and operations.", evidenceUrl: "https://northstar.example/services", confidence: "low" };
    sdk.openAiCreate.mockResolvedValue({ status: "completed", output_text: JSON.stringify({ candidates: [candidate] }), model: request.model, id: "resp_uncited", output: [{ type: "web_search_call" }, { type: "message", content: [{ type: "output_text", text: "No citation." , annotations: [] }] }] });
    await expect(completeOpenAiLeadDiscovery({ model: request.model, system: "Research", input: "Question", maxOutputTokens: 80, timeoutMs: 10_000, allowedDomains: [] })).rejects.toThrow("matching public citation");
  });
});
