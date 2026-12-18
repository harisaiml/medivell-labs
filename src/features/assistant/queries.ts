import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function loadAssistantLeadOptions() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data, error } = await supabase.from("leads")
    .select("id, company_name, industry, status")
    .eq("owner_id", user.id).is("deleted_at", null)
    .order("created_at", { ascending: false }).limit(100);
  return { leads: error ? [] : data ?? [], error: error ? "Could not load lead selection options." : null };
}

export async function loadAssistantProjectOptions() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data, error } = await supabase.from("projects")
    .select("id, name, status")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false }).limit(50);
  return { projects: error ? [] : data ?? [], error: error ? "Could not load project selection options." : null };
}
