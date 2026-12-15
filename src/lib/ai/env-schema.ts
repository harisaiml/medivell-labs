import { z } from "zod";

const optionalSecret = z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.string().min(1).optional());
export const aiEnvSchema = z.object({
  OPENAI_API_KEY: optionalSecret,
  GEMINI_API_KEY: optionalSecret,
});

export type AiEnv = z.infer<typeof aiEnvSchema>;
