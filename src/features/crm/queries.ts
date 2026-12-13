import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { leadStatuses } from "./domain";

const pageSize = 50;

export async function loadCrmWorkspace(search: { q?: string; status?: string; source?: string; page?: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const now = Date.now();

  const page = Math.max(1, Math.min(10000, Number.parseInt(search.page ?? "1", 10) || 1));
  const query = (search.q ?? "").trim().slice(0, 80);
  const status = leadStatuses.find((candidate) => candidate === search.status);
  const source = (search.source ?? "").trim().slice(0, 100);
  const from = (page - 1) * pageSize;

  let leadsQuery = supabase.from("leads").select("*", { count: "exact" })
    .eq("owner_id", user.id).is("deleted_at", null)
    .order("created_at", { ascending: false }).range(from, from + pageSize - 1);
  if (query) leadsQuery = leadsQuery.textSearch("search_document", query, { config: "simple", type: "websearch" });
  if (status) leadsQuery = leadsQuery.eq("status", status);
  if (source) leadsQuery = leadsQuery.eq("lead_source", source);

  const dealsQuery = supabase.from("deals").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(500);

  const [leadsResult, dealsResult] = await Promise.all([leadsQuery, dealsQuery]);
  if (leadsResult.error || dealsResult.error) return { query, status: status ?? null, source, page, pageSize, count: 0, leads: [], contacts: [], deals: [], activities: [], followUps: [], error: "Could not load CRM records. Try again.", now };

  const leads = leadsResult.data ?? [];
  const leadIds = leads.map((lead) => lead.id);
  if (leadIds.length === 0) return { query, status: status ?? null, source, page, pageSize, count: leadsResult.count ?? 0, leads, contacts: [], deals: [], activities: [], followUps: [], error: null, now };

  const [contactsResult, activitiesResult, followUpsResult] = await Promise.all([
    supabase.from("contacts").select("*").eq("owner_id", user.id).in("lead_id", leadIds).order("is_primary", { ascending: false }),
    supabase.from("activities").select("*").eq("owner_id", user.id).in("lead_id", leadIds).order("occurred_at", { ascending: false }).limit(150),
    supabase.from("follow_ups").select("*").eq("owner_id", user.id).in("lead_id", leadIds)
      .order("completed_at", { ascending: true, nullsFirst: true }).order("due_at", { ascending: true }).limit(150),
  ]);
  if (contactsResult.error || activitiesResult.error || followUpsResult.error) {
    return { query, status: status ?? null, source, page, pageSize, count: 0, leads: [], contacts: [], deals: [], activities: [], followUps: [], error: "Could not load CRM activity. Try again.", now };
  }

  const visibleLeadIds = new Set(leadIds);
  const deals = (dealsResult.data ?? []).filter((deal) => visibleLeadIds.has(deal.lead_id));
  return {
    query, status: status ?? null, source, page, pageSize, count: leadsResult.count ?? 0, leads,
    contacts: contactsResult.data ?? [], deals,
    activities: activitiesResult.data ?? [], followUps: followUpsResult.data ?? [], error: null, now,
  };
}
