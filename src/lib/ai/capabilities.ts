import { AiGatewayError, type AiCapability, type AiProviderId } from "./types";

const catalog: Record<AiProviderId, Record<string, readonly AiCapability[]>> = {
  openai: {
    "gpt-6.3-astra": ["text", "structured_output", "tools", "streaming"],
    "gpt-6.2-sol": ["text", "structured_output", "tools", "streaming"],
    "gpt-6.1-terra": ["text", "structured_output", "tools", "streaming"],
    "gpt-6-luna": ["text", "structured_output", "tools", "streaming"],
  },
  gemini: {
    "gemini-4-carbon": ["text", "structured_output", "tools", "streaming"],
    "gemini-4-neon": ["text", "structured_output", "tools", "streaming"],
    "gemini-4-hydrogen": ["text", "structured_output", "tools", "streaming"],
  },
};

export function assertModelCapability(provider: AiProviderId, model: string, capability: AiCapability) {
  if (!catalog[provider][model]?.includes(capability)) {
    throw new AiGatewayError("configuration", "The configured model is not verified for this operation.");
  }
}
