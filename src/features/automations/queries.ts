import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getN8nEnv } from "@/lib/ai/n8n-env";
import { loadN8nActivity, N8nConnectionError } from "./n8n-client";

export async function loadAiWorkflows() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  let config;
  try {
    config = getN8nEnv();
  } catch {
    return { data: null, state: "misconfigured" as const, error: "n8n settings are incomplete. Configure both server-side n8n variables." };
  }
  if (!config) return { data: null, state: "unconfigured" as const, error: null };

  try {
    const activity = await loadN8nActivity(config);
    return {
      data: {
        ...activity,
        instanceUrl: config.apiBaseUrl.replace(/\/api\/v1\/?$/, ""),
      },
      state: "connected" as const,
      error: null,
    };
  } catch (cause) {
    const message = cause instanceof N8nConnectionError
      ? cause.message
      : "n8n returned an unexpected response. Check the API key scopes and instance version.";
    return { data: null, state: "unavailable" as const, error: message };
  }
}
