import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function loadPlanningProjectOptions() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data, error } = await supabase.from("projects").select("id,name,status,starts_on,due_on")
    .eq("owner_id", user.id).in("status", ["planning", "active", "on_hold"])
    .order("updated_at", { ascending: false }).limit(100);
  return { projects: error ? [] : data ?? [], error: error ? "Could not load project options." : null };
}
