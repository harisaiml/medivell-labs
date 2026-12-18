import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const artifactInput = z.object({
  runId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9._ -]*\.(md|json|txt)$/i),
  content: z.string().min(1),
}).strict();
const mediaTypes = { md: "text/markdown", json: "application/json", txt: "text/plain" } as const;
const maxBytes = 2 * 1024 * 1024;

export async function createAiArtifact(input: unknown) {
  const parsed = artifactInput.safeParse(input);
  if (!parsed.success) return { data: null, error: "Artifact details are invalid." };
  const extension = parsed.data.fileName.split(".").at(-1)?.toLowerCase() as keyof typeof mediaTypes;
  const bytes = Buffer.from(parsed.data.content, "utf8");
  if (bytes.byteLength > maxBytes || bytes.includes(0)) return { data: null, error: "Artifact must be plain text under 2 MiB." };
  if (extension === "json") {
    try { JSON.parse(parsed.data.content); } catch { return { data: null, error: "JSON artifact is not valid JSON." }; }
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { data: null, error: "Sign in to manage AI artifacts." };
  const storagePath = `${user.id}/${parsed.data.runId}/${randomUUID()}-${parsed.data.fileName}`;
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const mediaType = mediaTypes[extension];
  const { error: uploadError } = await supabase.storage.from("ai-private-artifacts").upload(storagePath, bytes, { contentType: mediaType, upsert: false });
  if (uploadError) return { data: null, error: "Could not store the private artifact." };

  const { data, error: insertError } = await supabase.from("ai_artifacts").insert({
    owner_id: user.id, run_id: parsed.data.runId, storage_path: storagePath, file_name: parsed.data.fileName,
    media_type: mediaType, size_bytes: bytes.byteLength, sha256,
  }).select("id, file_name, media_type, size_bytes, sha256, created_at").single();
  if (insertError) {
    await supabase.storage.from("ai-private-artifacts").remove([storagePath]);
    return { data: null, error: "Could not register the private artifact." };
  }
  return { data, error: null };
}
