import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { LeadMagnet } from "./domain";

export async function loadLeadMagnets() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data, error } = await supabase.from("lead_magnets")
    .select("id,title,description,original_filename,file_format,content_type,size_bytes,created_at")
    .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200);

  return {
    leadMagnets: (data ?? []) as LeadMagnet[],
    error: error ? "Could not load your Lead Magnets. Refresh the page to try again." : null,
  };
}
