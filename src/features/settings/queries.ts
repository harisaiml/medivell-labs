import "server-only";
import { redirect } from "next/navigation";
import { getAiEnv } from "@/lib/ai/env";
import { createClient } from "@/lib/supabase/server";

export async function loadAiSettings() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const [configs, budgets, profile] = await Promise.all([
    supabase.from("ai_agent_configs").select("*").order("agent_key"),
    supabase.from("ai_owner_budgets").select("*").maybeSingle(),
    supabase.from("profiles").select("full_name, currency_code, timezone").eq("id", user.id).maybeSingle(),
  ]);
  if (configs.error || budgets.error || profile.error || !profile.data) throw new Error("Could not load workspace settings.");

  const env = getAiEnv();
  return {
    configs: configs.data,
    ownerBudget: budgets.data,
    profile: profile.data,
    email: user.email ?? null,
    providerKeys: {
      openai: Boolean(env.openAiApiKey),
      gemini: Boolean(env.geminiApiKey),
    },
  };
}
