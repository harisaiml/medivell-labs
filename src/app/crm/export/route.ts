import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { serializeCsv, leadStatuses, leadStatusLabels } from "@/features/crm/domain";
import { hasSupabaseEnv } from "@/lib/validation/env";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv(process.env)) return NextResponse.json({ error: "CRM is not configured." }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const term = (params.get("q") ?? "").trim().slice(0, 80);
  const source = (params.get("source") ?? "").trim().slice(0, 100);
  const status = leadStatuses.find((candidate) => candidate === params.get("status"));
  const rows: string[][] = [["Company", "Contact", "Email", "Phone", "Status", "Source", "Industry", "Country", "Location", "Services", "Website", "Notes"]];
  const batchSize = 500;
  let offset = 0;
  let leadCount = 0;

  while (true) {
    let query = supabase.from("leads").select("*").eq("owner_id", user.id).is("deleted_at", null)
      .order("created_at", { ascending: false }).range(offset, offset + batchSize - 1);
    if (term) query = query.textSearch("search_document", term, { config: "simple", type: "websearch" });
    if (status) query = query.eq("status", status);
    if (source) query = query.eq("lead_source", source);
    const { data, error } = await query;
    if (error) return NextResponse.json({ error: "Could not export CRM records." }, { status: 500 });
    const leads = data ?? [];
    if (leads.length === 0) break;
    leadCount += leads.length;
    if (leadCount > 10000) return NextResponse.json({ error: "Export exceeds 10,000 leads. Narrow the filters and try again." }, { status: 413 });

    const ids = leads.map((lead) => lead.id);
    const { data: contacts, error: contactsError } = await supabase.from("contacts").select("lead_id,name,email,phone")
      .eq("owner_id", user.id).eq("is_primary", true).in("lead_id", ids);
    if (contactsError) return NextResponse.json({ error: "Could not export CRM records." }, { status: 500 });
    const contactsByLead = new Map((contacts ?? []).map((contact) => [contact.lead_id, contact]));

    for (const lead of leads) {
      const contact = contactsByLead.get(lead.id);
      rows.push([lead.company_name, contact?.name ?? "", contact?.email ?? "", contact?.phone ?? "", leadStatusLabels[lead.status], lead.lead_source ?? "", lead.industry ?? "", lead.country ?? "", lead.location ?? "", lead.services_required.join("; "), lead.website ?? "", lead.notes ?? ""]);
    }
    if (leads.length < batchSize) break;
    offset += batchSize;
  }

  const csv = `\uFEFF${serializeCsv(rows)}`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="medivell-labs-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
