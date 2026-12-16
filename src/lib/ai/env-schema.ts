import { z } from "zod";

const optionalSecret = z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.string().min(1).optional());
const optionalUrl = z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.string().url().optional());
export const aiEnvSchema = z.object({
  OPENAI_API_KEY: optionalSecret,
  GEMINI_API_KEY: optionalSecret,
  N8N_HANDOFF_WEBHOOK_URL: optionalUrl,
  N8N_HANDOFF_HMAC_SECRET: z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.string().min(32).optional()),
}).superRefine((value, context) => {
  if (Boolean(value.N8N_HANDOFF_WEBHOOK_URL) !== Boolean(value.N8N_HANDOFF_HMAC_SECRET)) {
    context.addIssue({ code: "custom", message: "Set both n8n handoff variables or leave both empty." });
  }
  if (value.N8N_HANDOFF_WEBHOOK_URL) {
    try {
      const url = new URL(value.N8N_HANDOFF_WEBHOOK_URL);
      const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if ((url.protocol !== "https:" && !localHttp) || url.username || url.password || url.hash) {
        context.addIssue({ code: "custom", path: ["N8N_HANDOFF_WEBHOOK_URL"], message: "Use an HTTPS webhook URL (HTTP is allowed only for localhost), without credentials or a fragment." });
      }
    } catch {
      context.addIssue({ code: "custom", path: ["N8N_HANDOFF_WEBHOOK_URL"], message: "Enter a valid n8n webhook URL." });
    }
  }
});

export const n8nEnvSchema = z.object({
  N8N_API_BASE_URL: optionalUrl,
  N8N_API_KEY: optionalSecret,
}).superRefine((value, context) => {
  if (Boolean(value.N8N_API_BASE_URL) !== Boolean(value.N8N_API_KEY)) {
    context.addIssue({ code: "custom", message: "Set both n8n API environment variables or leave both empty." });
  }
  if (value.N8N_API_BASE_URL) {
    try {
      const url = new URL(value.N8N_API_BASE_URL);
      const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if ((url.protocol !== "https:" && !localHttp) || url.username || url.password || url.search || url.hash || !url.pathname.replace(/\/$/, "").endsWith("/api/v1")) {
        context.addIssue({ code: "custom", path: ["N8N_API_BASE_URL"], message: "Use an HTTPS n8n API base URL ending in /api/v1 (HTTP is allowed only for localhost)." });
      }
    } catch {
      context.addIssue({ code: "custom", path: ["N8N_API_BASE_URL"], message: "Enter a valid n8n API base URL." });
    }
  }
});

export type AiEnv = z.infer<typeof aiEnvSchema>;
