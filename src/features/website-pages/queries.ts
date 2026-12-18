import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { websitePageStatuses, websitePageTypes } from "./domain";
import type { Database } from "@/lib/supabase/database.types";

type WebsitePage = Database["public"]["Tables"]["website_pages"]["Row"];
const pageSize = 40;

export async function loadWebsitePages(search: { q?: string; status?: string; type?: string; page?: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const query = (search.q ?? "").trim().replace(/[%_\\]/g, "").slice(0, 100);
  const status = websitePageStatuses.find((value) => value === search.status) ?? null;
  const type = websitePageTypes.find((value) => value === search.type) ?? null;
  const page = Math.max(1, Math.min(10000, Number.parseInt(search.page ?? "1", 10) || 1));
  let pagesQuery = supabase.from("website_pages").select("*", { count: "exact" })
    .eq("owner_id", user.id).order("updated_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (query) pagesQuery = pagesQuery.ilike("name", `%${query}%`);
  if (status) pagesQuery = pagesQuery.eq("status", status);
  if (type) pagesQuery = pagesQuery.eq("page_type", type);

  const { data, count, error } = await pagesQuery;
  return {
    pages: (data ?? []) as WebsitePage[], count: count ?? 0, page, pageSize, query, status, type,
    error: error ? "Could not load tracked pages. Try again." : null,
  };
}
