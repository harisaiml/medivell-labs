import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/features/sales-ops/domain";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to download." }, { status: 401 });
  const { data: entry, error } = await db.from("sales_ops_entries").select("storage_path,original_filename")
    .eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (error || !entry?.storage_path?.startsWith(`${user.id}/`) || !entry.original_filename)
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  const { data, error: downloadError } = await db.storage.from("agency-sales-ops")
    .createSignedUrl(entry.storage_path, 60, { download: entry.original_filename });
  if (downloadError || !data?.signedUrl) return NextResponse.json({ error: "Download unavailable." }, { status: 503 });
  return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
