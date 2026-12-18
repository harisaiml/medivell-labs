import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();

export async function GET(_request: Request, { params }: { params: Promise<{ artifactId: string }> }) {
  const { artifactId } = await params;
  if (!idSchema.safeParse(artifactId).success) return Response.json({ error: "Not found." }, { status: 404 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Authentication required." }, { status: 401 });
  const { data: artifact } = await supabase.from("ai_artifacts").select("storage_path").eq("id", artifactId).eq("owner_id", user.id).maybeSingle();
  if (!artifact) return Response.json({ error: "Not found." }, { status: 404 });
  const { data, error } = await supabase.storage.from("ai-private-artifacts").createSignedUrl(artifact.storage_path, 60, { download: true });
  if (error || !data?.signedUrl) return Response.json({ error: "Artifact unavailable." }, { status: 404 });
  return Response.redirect(data.signedUrl, 302);
}
