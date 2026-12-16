import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAiHandoffEnv } from "./env";
import { signHandoffEnvelope } from "./handoff-signature";

const inputSchema = z.object({ runId: z.string().uuid() }).strict();

export async function prepareSignedN8nHandoff(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { data: null, error: "Handoff request is invalid." };
  const config = getAiHandoffEnv();
  if (!config) return { data: null, error: "Signed n8n handoff is not configured." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { data: null, error: "Sign in to prepare an n8n handoff." };

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  const { error: issueError } = await supabase.rpc("issue_ai_handoff_callback", {
    p_run_id: parsed.data.runId, p_token_hash: tokenHash, p_expires_at: expiresAt,
  });
  if (issueError) return { data: null, error: "Could not prepare the callback token for this run." };

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = randomUUID();
  const body = JSON.stringify({ version: 1, runId: parsed.data.runId, expiresAt, callbackToken: token });
  return {
    data: {
      webhookUrl: config.webhookUrl,
      body,
      headers: {
        "content-type": "application/json",
        "x-agencyos-timestamp": timestamp,
        "x-agencyos-nonce": nonce,
        "x-agencyos-signature": signHandoffEnvelope(config.hmacSecret, timestamp, nonce, body),
      },
    },
    error: null,
  };
}
