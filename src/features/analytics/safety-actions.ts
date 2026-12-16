"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const decisionSchema = z.object({ id: z.string().uuid(), approve: z.enum(["true", "false"]) });
const idSchema = z.string().uuid();

export async function decideAiApproval(formData: FormData) {
  const parsed = decisionSchema.safeParse({ id: formData.get("id"), approve: formData.get("approve") });
  if (!parsed.success) return;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.rpc("decide_ai_approval", { p_approval_id: parsed.data.id, p_approve: parsed.data.approve === "true" });
  revalidatePath("/analytics");
}

export async function deleteAiArtifact(formData: FormData) {
  const parsed = idSchema.safeParse(formData.get("id"));
  if (!parsed.success) return;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data: artifact } = await supabase.from("ai_artifacts").select("storage_path").eq("id", parsed.data).eq("owner_id", user.id).maybeSingle();
  if (!artifact) return;
  const { error: removeError } = await supabase.storage.from("ai-private-artifacts").remove([artifact.storage_path]);
  if (removeError) return;
  const { error: deleteError } = await supabase.from("ai_artifacts").delete().eq("id", parsed.data).eq("owner_id", user.id);
  if (!deleteError) revalidatePath("/analytics");
}
