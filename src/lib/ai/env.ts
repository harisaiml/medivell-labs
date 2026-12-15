import "server-only";
import { aiEnvSchema } from "./env-schema";

export function getAiEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = aiEnvSchema.parse(source);
  return {
    openAiApiKey: parsed.OPENAI_API_KEY,
    geminiApiKey: parsed.GEMINI_API_KEY,
  };
}
