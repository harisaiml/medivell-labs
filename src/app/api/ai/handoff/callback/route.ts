import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const callbackSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  receipt: z.enum(["accepted", "rejected", "failed"]),
}).strict();
const maxBodyBytes = 2048;

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return Response.json({ error: "Unsupported content type." }, { status: 415 });
  }
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) return Response.json({ error: "Request too large." }, { status: 413 });

  let body = "";
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: "Invalid request." }, { status: 400 });
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      body += decoder.decode(value, { stream: true });
      if (new TextEncoder().encode(body).byteLength > maxBodyBytes) {
        await reader.cancel();
        return Response.json({ error: "Request too large." }, { status: 413 });
      }
    }
    body += decoder.decode();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  let json: unknown;
  try { json = JSON.parse(body); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
  const parsed = callbackSchema.safeParse(json);
  if (!parsed.success) return Response.json({ error: "Invalid callback payload." }, { status: 400 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("receive_ai_handoff_callback", { p_token: parsed.data.token, p_receipt: parsed.data.receipt });
  if (error) return Response.json({ error: "Could not process callback." }, { status: 500 });
  if (!data) return Response.json({ error: "Callback is invalid, expired, or already used." }, { status: 410 });
  return Response.json({ received: true }, { status: 200 });
}
