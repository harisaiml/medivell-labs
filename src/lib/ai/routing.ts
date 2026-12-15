import { z } from "zod";
import { AiGatewayError, type AiProviderId } from "./types";

const modelIdSchema = z.string().min(1).max(120).regex(/^[a-zA-Z0-9._:-]+$/);

export function validateModelSelection(provider: AiProviderId, model: string) {
  if (provider !== "openai" && provider !== "gemini") throw new AiGatewayError("configuration", "The selected AI provider is unsupported.");
  return modelIdSchema.parse(model);
}
