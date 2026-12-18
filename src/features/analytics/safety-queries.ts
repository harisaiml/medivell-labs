import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function loadAiSafetyReview() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const [approvals, artifacts] = await Promise.all([
    supabase.from("ai_approval_requests").select("id, run_id, action_key, preview, status, expires_at, created_at")
      .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("ai_artifacts").select("id, run_id, file_name, media_type, size_bytes, sha256, created_at")
      .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(100),
  ]);
  return {
    approvals: approvals.error ? [] : approvals.data ?? [],
    artifacts: artifacts.error ? [] : artifacts.data ?? [],
    error: approvals.error || artifacts.error ? "Could not load the AI review records." : null,
  };
}
