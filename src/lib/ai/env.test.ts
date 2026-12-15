import { describe, expect, it } from "vitest";
import { aiEnvSchema } from "./env-schema";

describe("AI provider environment parsing", () => {
  it("allows unconfigured providers to remain blank", () => {
    expect(aiEnvSchema.parse({ OPENAI_API_KEY: "", GEMINI_API_KEY: undefined })).toEqual({});
  });

  it("preserves nonempty configured keys and treats whitespace-only values as blank", () => {
    expect(aiEnvSchema.parse({ OPENAI_API_KEY: "sk-example" }).OPENAI_API_KEY).toBe("sk-example");
    expect(aiEnvSchema.parse({ OPENAI_API_KEY: " " })).toEqual({});
  });
});
