import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { executiveDashboardSchema } from "./domain";

export async function loadExecutiveDashboard() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data, error } = await supabase.rpc("get_executive_dashboard");
  if (error) return { dashboard: null, error: "Could not load your workspace overview. Try again." };
  const parsed = executiveDashboardSchema.safeParse(data);
  if (!parsed.success) return { dashboard: null, error: "The workspace overview returned invalid data. Try again." };
  return { dashboard: parsed.data, error: null };
}
