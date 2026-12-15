import { describe, expect, it } from "vitest";
import { validateModelSelection } from "./routing";
import { assertModelCapability } from "./capabilities";
import { AiGatewayError } from "./types";

describe("AI gateway request validation", () => {
  it("accepts explicit provider model identifiers", () => {
    expect(validateModelSelection("openai", "gpt-6.3-astra")).toBe("gpt-6.3-astra");
    expect(validateModelSelection("gemini", "gemini-4-carbon")).toBe("gemini-4-carbon");
  });

  it("rejects empty or unsafe model identifiers", () => {
    expect(() => validateModelSelection("openai", "")).toThrow();
    expect(() => validateModelSelection("openai", "model\nignore policies")).toThrow();
    expect(() => validateModelSelection("openai", "x".repeat(121))).toThrow();
  });

  it("exposes a sanitized normalized error type", () => {
    const error = new AiGatewayError("rate_limited", "Provider throttled the request.", true);
    expect(error.code).toBe("rate_limited");
    expect(error.retryable).toBe(true);
    expect(error.message).not.toContain("key");
  });

  it("fails closed when a model has not been verified for the requested capability", () => {
    expect(() => assertModelCapability("openai", "gpt-6.3-astra", "structured_output")).not.toThrow();
    expect(() => assertModelCapability("gemini", "unverified-model", "streaming")).toThrow();
  });
});
