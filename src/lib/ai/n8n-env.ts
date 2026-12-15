import "server-only";
import { n8nEnvSchema } from "./env-schema";

export function getN8nEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = n8nEnvSchema.parse(source);
  if (!parsed.N8N_API_BASE_URL || !parsed.N8N_API_KEY) return null;
  return {
    apiBaseUrl: parsed.N8N_API_BASE_URL.replace(/\/+$/, ""),
    apiKey: parsed.N8N_API_KEY,
  };
}
