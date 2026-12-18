import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createAssistantPayloadReview, matchesAssistantPayloadReview } from "./payload-review";

describe("assistant provider payload review", () => {
  const payload = { provider: "openai" as const, model: "verified-model", system: "Fixed assistant instructions", question: "Summarize", context: "Selected project 1 is active" };

  it("shows the exact bounded input serialized for the gateway", () => {
    const review = createAssistantPayloadReview(payload);
    expect(review.input).toBe(JSON.stringify({ question: payload.question, context: payload.context }));
  });

  it("binds confirmation to provider, model, question, and context", () => {
    const review = createAssistantPayloadReview(payload);
    expect(matchesAssistantPayloadReview(review.digest, createAssistantPayloadReview(payload).digest)).toBe(true);
    expect(matchesAssistantPayloadReview(review.digest, createAssistantPayloadReview({ ...payload, model: "other-model" }).digest)).toBe(false);
    expect(matchesAssistantPayloadReview(review.digest, createAssistantPayloadReview({ ...payload, provider: "gemini" }).digest)).toBe(false);
    expect(matchesAssistantPayloadReview(review.digest, createAssistantPayloadReview({ ...payload, system: "changed instructions" }).digest)).toBe(false);
    expect(matchesAssistantPayloadReview(review.digest, createAssistantPayloadReview({ ...payload, question: "changed question" }).digest)).toBe(false);
    expect(matchesAssistantPayloadReview(review.digest, createAssistantPayloadReview({ ...payload, context: "changed" }).digest)).toBe(false);
    expect(matchesAssistantPayloadReview(review.digest, "bad")).toBe(false);
  });

  it("keeps the preview server action separate from provider execution", () => {
    const source = readFileSync(new URL("./actions.ts", import.meta.url), "utf8");
    const previewAction = source.split("export async function previewAssistantAction")[1]?.split("export async function runAssistantAction")[0];
    expect(previewAction).toBeDefined();
    expect(previewAction).not.toContain("runConfigured");
  });
});
