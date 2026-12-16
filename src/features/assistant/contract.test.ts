import { describe, expect, it } from "vitest";
import { assistantOutputSchema, parseAssistantRequest } from "./contract";

describe("read-only assistant contract", () => {
  const valid = { question: "Help outline a plan", context: "A small website project", providerNotice: "true", idempotencyKey: "4f66a428-8e85-4088-8db1-7589c52176d6" };

  it("requires explicit provider disclosure and a valid idempotency key", () => {
    expect(parseAssistantRequest(valid).success).toBe(true);
    expect(parseAssistantRequest({ ...valid, providerNotice: "false" }).success).toBe(false);
    expect(parseAssistantRequest({ ...valid, idempotencyKey: "bad" }).success).toBe(false);
  });

  it("rejects oversized context and extra fields", () => {
    expect(parseAssistantRequest({ ...valid, context: "x".repeat(8001) }).success).toBe(false);
    expect(parseAssistantRequest({ ...valid, runId: "untrusted" }).success).toBe(false);
  });

  it("accepts bounded answer text only", () => {
    expect(assistantOutputSchema.safeParse({ answer: "Here is a plan." }).success).toBe(true);
    expect(assistantOutputSchema.safeParse({ answer: "" }).success).toBe(false);
    expect(assistantOutputSchema.safeParse({ answer: "x".repeat(12001) }).success).toBe(false);
    expect(assistantOutputSchema.safeParse({ answer: "Fine", tool: "execute" }).success).toBe(false);
  });
});
