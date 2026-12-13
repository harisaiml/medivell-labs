import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { clientStatuses } from "./domain";
import type { Database } from "@/lib/supabase/database.types";

type Tables = Database["public"]["Tables"];
type Client = Tables["clients"]["Row"];
type Deal = Tables["deals"]["Row"];
type Lead = Tables["leads"]["Row"];
type Contact = Tables["contacts"]["Row"];
type OnboardingItem = Tables["client_onboarding_items"]["Row"];

const pageSize = 40;

export async function loadClientsWorkspace(search: { q?: string; status?: string; page?: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const query = (search.q ?? "").trim().replace(/[%_\\]/g, "").slice(0, 80);
  const status = clientStatuses.find((value) => value === search.status) ?? null;
  const page = Math.max(1, Math.min(10000, Number.parseInt(search.page ?? "1", 10) || 1));
  let clientsQuery = supabase.from("clients").select("*", { count: "exact" })
    .eq("owner_id", user.id).order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (query) clientsQuery = clientsQuery.ilike("company_name", `%${query}%`);
  if (status) clientsQuery = clientsQuery.eq("status", status);

  const [clientsResult, dealsResult, clientLeadResult] = await Promise.all([
    clientsQuery,
    supabase.from("deals").select("*").eq("owner_id", user.id).eq("stage", "won")
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("clients").select("lead_id").eq("owner_id", user.id).limit(5000),
  ]);
  if (clientsResult.error || dealsResult.error || clientLeadResult.error) {
    return { clients: [] as Client[], wonDeals: [] as Array<{ deal: Deal; lead: Lead; contact: Contact }>, onboardingCounts: {} as Record<string, { complete: number; total: number }>, count: 0, page, pageSize, query, status, error: "Could not load client records. Try again." };
  }
  const clients = clientsResult.data ?? [];
  const count = clientsResult.count ?? 0;
  const clientIds = clients.map((client) => client.id);
  const onboardingResult = clientIds.length
    ? await supabase.from("client_onboarding_items").select("client_id, completed_at").eq("owner_id", user.id).in("client_id", clientIds)
    : { data: [], error: null };
  if (onboardingResult.error) {
    return { clients, wonDeals: [] as Array<{ deal: Deal; lead: Lead; contact: Contact }>, onboardingCounts: {}, count, page, pageSize, query, status, error: "Could not load onboarding progress. Try again." };
  }
  const onboardingCounts: Record<string, { complete: number; total: number }> = {};
  for (const item of onboardingResult.data ?? []) {
    const progress = onboardingCounts[item.client_id] ?? { complete: 0, total: 0 };
    progress.total += 1;
    if (item.completed_at) progress.complete += 1;
    onboardingCounts[item.client_id] = progress;
  }
  const candidates = dealsResult.data ?? [];
  const leadIds = [...new Set(candidates.map((deal) => deal.lead_id))];
  if (!leadIds.length) return { clients, wonDeals: [], onboardingCounts, count, page, pageSize, query, status, error: null };

  const [{ data: leads, error: leadsError }, { data: contacts, error: contactsError }] = await Promise.all([
    supabase.from("leads").select("*").eq("owner_id", user.id).is("deleted_at", null)
      .neq("status", "disqualified").in("id", leadIds),
    supabase.from("contacts").select("*").eq("owner_id", user.id).eq("is_primary", true).in("lead_id", leadIds),
  ]);
  if (leadsError || contactsError) {
    return { clients, wonDeals: [], onboardingCounts, count, page, pageSize, query, status, error: "Could not load won deal details. Try again." };
  }

  const convertedLeadIds = new Set((clientLeadResult.data ?? []).map((client) => client.lead_id));
  const leadsById = new Map((leads ?? []).map((lead) => [lead.id, lead]));
  const contactsByLead = new Map((contacts ?? []).map((contact) => [contact.lead_id, contact]));
  const seenLeads = new Set<string>();
  const wonDeals = candidates.flatMap((deal) => {
    const lead = leadsById.get(deal.lead_id);
    const contact = contactsByLead.get(deal.lead_id);
    if (!lead || !contact || convertedLeadIds.has(deal.lead_id) || seenLeads.has(deal.lead_id)) return [];
    seenLeads.add(deal.lead_id);
    return [{ deal, lead, contact }];
  });
  return { clients, wonDeals, onboardingCounts, count, page, pageSize, query, status, error: null };
}

export async function loadClientDetail(clientId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: client, error: clientError } = await supabase.from("clients").select("*")
    .eq("id", clientId).eq("owner_id", user.id).maybeSingle();
  if (clientError) return { client: null, deal: null, items: [] as OnboardingItem[], error: "Could not load client details." };
  if (!client) notFound();

  const [dealResult, itemsResult] = await Promise.all([
    supabase.from("deals").select("*").eq("id", client.deal_id).eq("owner_id", user.id).maybeSingle(),
    supabase.from("client_onboarding_items").select("*").eq("client_id", client.id)
      .eq("owner_id", user.id).order("position", { ascending: true }),
  ]);
  if (dealResult.error || itemsResult.error) return { client, deal: null, items: [] as OnboardingItem[], error: "Could not load the linked deal or onboarding checklist." };
  return { client, deal: dealResult.data, items: itemsResult.data ?? [], error: null };
}
