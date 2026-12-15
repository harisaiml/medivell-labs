import { describe, expect, it } from "vitest";
import { aiEnvSchema, n8nEnvSchema } from "./env-schema";

describe("AI provider environment parsing", () => {
  it("allows unconfigured providers to remain blank", () => {
    expect(aiEnvSchema.parse({ OPENAI_API_KEY: "", GEMINI_API_KEY: undefined })).toEqual({});
  });

  it("preserves nonempty configured keys and treats whitespace-only values as blank", () => {
    expect(aiEnvSchema.parse({ OPENAI_API_KEY: "sk-example" }).OPENAI_API_KEY).toBe("sk-example");
    expect(aiEnvSchema.parse({ OPENAI_API_KEY: " " })).toEqual({});
  });
});

describe("n8n environment validation", () => {
  it("allows n8n to remain unconfigured", () => {
    expect(n8nEnvSchema.parse({ N8N_API_BASE_URL: "", N8N_API_KEY: "" })).toEqual({});
  });

  it("requires a valid HTTPS API base URL and its matching key", () => {
    const valid = { N8N_API_BASE_URL: "https://flows.example.com/api/v1", N8N_API_KEY: "private-key" };
    expect(n8nEnvSchema.safeParse(valid).success).toBe(true);
    expect(n8nEnvSchema.safeParse({ ...valid, N8N_API_BASE_URL: "http://flows.example.com/api/v1" }).success).toBe(false);
    expect(n8nEnvSchema.safeParse({ ...valid, N8N_API_BASE_URL: "https://flows.example.com/" }).success).toBe(false);
    expect(n8nEnvSchema.safeParse({ ...valid, N8N_API_KEY: "" }).success).toBe(false);
    expect(n8nEnvSchema.safeParse({ N8N_API_BASE_URL: "http://localhost:5678/api/v1", N8N_API_KEY: "local-key" }).success).toBe(true);
  });
});
