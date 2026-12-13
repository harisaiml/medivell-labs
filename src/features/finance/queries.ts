import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type Tables = Database["public"]["Tables"];
type Invoice = Tables["invoices"]["Row"];
type Item = Tables["invoice_items"]["Row"];
type Payment = Tables["payments"]["Row"];
type Expense = Tables["expenses"]["Row"];
type Client = Tables["clients"]["Row"];

export async function loadFinanceWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [invoicesResult, clientsResult, expensesResult, itemsResult, paymentsResult, profileResult] = await Promise.all([
    supabase.from("invoices").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("clients").select("id, company_name").eq("owner_id", user.id).order("company_name").limit(1000),
    supabase.from("expenses").select("*").eq("owner_id", user.id).order("spent_on", { ascending: false }).limit(200),
    supabase.from("invoice_items").select("*").eq("owner_id", user.id).order("created_at", { ascending: true }).limit(2000),
    supabase.from("payments").select("*").eq("owner_id", user.id).order("paid_on", { ascending: false }).limit(2000),
    supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
  ]);
  const error = invoicesResult.error || clientsResult.error || expensesResult.error || itemsResult.error || paymentsResult.error || profileResult.error
    ? "Could not load finance records. Try again." : null;
  const invoices = invoicesResult.data ?? [];
  const items = itemsResult.data ?? [];
  const payments = paymentsResult.data ?? [];
  const amounts = new Map<string, { total: number; paid: number }>();
  for (const item of items) {
    const invoice = amounts.get(item.invoice_id) ?? { total: 0, paid: 0 };
    invoice.total += Number(item.line_total);
    amounts.set(item.invoice_id, invoice);
  }
  for (const payment of payments) {
    const invoice = amounts.get(payment.invoice_id) ?? { total: 0, paid: 0 };
    invoice.paid += Number(payment.amount);
    amounts.set(payment.invoice_id, invoice);
  }
  return {
    invoices: invoices as Invoice[], clients: (clientsResult.data ?? []) as Array<Pick<Client, "id" | "company_name">>,
    expenses: (expensesResult.data ?? []) as Expense[], items: items as Item[], payments: payments as Payment[],
    amounts, currency: profileResult.data?.currency_code ?? "PKR", error,
  };
}
