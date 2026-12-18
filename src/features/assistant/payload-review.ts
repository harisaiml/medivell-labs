import { createHash, timingSafeEqual } from "node:crypto";

export type AssistantPayloadInput = { provider: "openai" | "gemini"; model: string; system: string; question: string; context: string };

export function createAssistantPayloadReview(value: AssistantPayloadInput) {
  const input = JSON.stringify({ question: value.question, context: value.context });
  const canonical = JSON.stringify({ agent: "assistant", provider: value.provider, model: value.model, system: value.system, input });
  const digest = createHash("sha256").update(canonical, "utf8").digest("hex");
  return { input, digest };
}

export function matchesAssistantPayloadReview(expected: string, actual: string) {
  if (!/^[a-f0-9]{64}$/.test(expected) || !/^[a-f0-9]{64}$/.test(actual)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}
