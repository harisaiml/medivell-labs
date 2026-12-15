import "server-only";
import { redirect } from "next/navigation";
import { getAiEnv } from "@/lib/ai/env";
import { createClient } from "@/lib/supabase/server";

export async function loadAiSettings() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const [configs, budgets] = await Promise.all([
    supabase.from("ai_agent_configs").select("*").order("agent_key"),
    supabase.from("ai_owner_budgets").select("*").maybeSingle(),
  ]);
  if (configs.error || budgets.error) throw new Error("Could not load AI settings.");

  const env = getAiEnv();
  return {
    configs: configs.data,
    ownerBudget: budgets.data,
    providerKeys: {
      openai: Boolean(env.openAiApiKey),
      gemini: Boolean(env.geminiApiKey),
    },
  };
}
