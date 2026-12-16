import "server-only";
import { aiEnvSchema } from "./env-schema";

export function getAiEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = aiEnvSchema.parse(source);
  return {
    openAiApiKey: parsed.OPENAI_API_KEY,
    geminiApiKey: parsed.GEMINI_API_KEY,
  };
}

export function getAiHandoffEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = aiEnvSchema.parse(source);
  if (!parsed.N8N_HANDOFF_WEBHOOK_URL || !parsed.N8N_HANDOFF_HMAC_SECRET) return null;
  return { webhookUrl: parsed.N8N_HANDOFF_WEBHOOK_URL, hmacSecret: parsed.N8N_HANDOFF_HMAC_SECRET };
}
