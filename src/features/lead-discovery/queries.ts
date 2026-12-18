import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { matchLeadDiscoveryDuplicates, normalizeBusinessDomain, type LeadDiscoveryCandidate } from "./domain";

export async function findLeadDiscoveryDuplicates(supabase: SupabaseClient<Database>, ownerId: string, candidates: readonly LeadDiscoveryCandidate[]) {
  const ownerLeads = new Map<string, { id: string; company_name: string; website: string | null }>();
  for (const candidate of candidates) {
    const companyName = candidate.companyName.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
    const domain = normalizeBusinessDomain(candidate.website);
    const [nameResult, domainResult] = await Promise.all([
      supabase.from("leads").select("id,company_name,website").eq("owner_id", ownerId).is("deleted_at", null).ilike("company_name", companyName).limit(50),
      domain ? supabase.from("leads").select("id,company_name,website").eq("owner_id", ownerId).is("deleted_at", null).ilike("website", `%${domain}%`).limit(50) : Promise.resolve({ data: [], error: null }),
    ]);
    if (nameResult.error || domainResult.error) return { data: null, error: "Could not safely check CRM duplicates. Try again before importing." };
    for (const lead of [...(nameResult.data ?? []), ...(domainResult.data ?? [])]) ownerLeads.set(lead.id, lead);
  }
  return { data: matchLeadDiscoveryDuplicates(candidates, [...ownerLeads.values()]), error: null };
}
