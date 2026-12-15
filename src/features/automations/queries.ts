import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getN8nEnv } from "@/lib/ai/n8n-env";
import { loadN8nActivity, N8nConnectionError } from "./n8n-client";

export async function loadAiWorkflows() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const [notesResult, assetsResult] = await Promise.all([
    supabase.from("workflow_notes").select("id,title,body,color,created_at,updated_at")
      .eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(80),
    supabase.from("workflow_assets").select("id,display_name,platform,description,original_filename,file_format,size_bytes,created_at")
      .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(100),
  ]);
  const dataError = notesResult.error || assetsResult.error ? "Could not load your notes and workflow library. Refresh the page to try again." : null;
  const notes = notesResult.data ?? [];
  const assets = assetsResult.data ?? [];

  let config;
  try {
    config = getN8nEnv();
  } catch {
    return { notes, assets, dataError, n8n: { data: null, state: "misconfigured" as const, error: "n8n settings are incomplete. Configure both server-side n8n variables." } };
  }
  if (!config) return { notes, assets, dataError, n8n: { data: null, state: "unconfigured" as const, error: null } };

  try {
    const activity = await loadN8nActivity(config);
    return {
      notes,
      assets,
      dataError,
      n8n: {
        data: { ...activity, instanceUrl: config.apiBaseUrl.replace(/\/api\/v1\/?$/, "") },
        state: "connected" as const,
        error: null,
      },
    };
  } catch (cause) {
    const message = cause instanceof N8nConnectionError
      ? cause.message
      : "n8n returned an unexpected response. Check the API key scopes and instance version.";
    return { notes, assets, dataError, n8n: { data: null, state: "unavailable" as const, error: message } };
  }
}
