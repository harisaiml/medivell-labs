import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { salesTypes, type SalesEntry, type SalesLabel } from "./domain";

export async function loadSalesOps() {
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) redirect("/login");
  const [entries, labels] = await Promise.all([
    db.from("sales_ops_entries").select("id,title,type,notes,url,original_filename,created_at")
      .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    db.from("sales_ops_labels").select("id,name").eq("owner_id", user.id).order("name").limit(1000),
  ]);
  if (entries.error || labels.error) return { entries: [] as SalesEntry[], labels: [] as SalesLabel[], error: "Could not load Sales Ops. Refresh to try again." };
  const rows = entries.data ?? [];
  const assignments: { entry_id: string; label_id: string }[] = [];
  if (rows.length) {
    for (let start = 0; ; start += 1000) {
      const result = await db.from("sales_ops_entry_labels").select("entry_id,label_id")
        .eq("owner_id", user.id).in("entry_id", rows.map((row) => row.id))
        .order("entry_id").order("label_id").range(start, start + 999);
      if (result.error) return { entries: [] as SalesEntry[], labels: [] as SalesLabel[], error: "Could not load entry labels." };
      assignments.push(...result.data);
      if (result.data.length < 1000) break;
    }
  }
  const result: SalesEntry[] = rows.map((row) => ({
    ...row, type: salesTypes.find((type) => type === row.type) ?? "Other",
    labelIds: assignments.filter((item) => item.entry_id === row.id).map((item) => item.label_id),
  }));
  return { entries: result, labels: labels.data ?? [], error: null };
}
