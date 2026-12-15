import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: NextRequest, context: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await context.params;
  if (!z.uuid().safeParse(assetId).success) return NextResponse.json({ error: "File not found." }, { status: 404 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to download this file." }, { status: 401 });
  const { data: asset, error } = await supabase.from("workflow_assets")
    .select("storage_path,original_filename").eq("id", assetId).eq("owner_id", user.id).maybeSingle();
  if (error || !asset || !asset.storage_path.startsWith(`${user.id}/`)) return NextResponse.json({ error: "File not found." }, { status: 404 });

  const { data, error: storageError } = await supabase.storage.from("agency-workflow-library")
    .createSignedUrl(asset.storage_path, 60, { download: asset.original_filename });
  if (storageError || !data?.signedUrl) return NextResponse.json({ error: "Could not prepare the download." }, { status: 503 });
  return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
