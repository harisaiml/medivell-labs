import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { toMinorUnits } from "./domain";
import { loadAllPages, visitAllPages } from "./pagination";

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

  const [invoicesResult, clientsResult, recentExpensesResult, profileResult] = await Promise.all([
    supabase.from("invoices").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("clients").select("id, company_name").eq("owner_id", user.id).order("company_name").limit(1000),
    supabase.from("expenses").select("*").eq("owner_id", user.id).order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(200),
    supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
  ]);
  const invoices = invoicesResult.data ?? [];
  const invoiceIds = invoices.map(({ id }) => id);
  const expenseTotals = new Map<string, bigint>();
  let expenseCount = 0;
  const [items, payments, expenseCountResult] = await Promise.all([
    invoiceIds.length ? loadAllPages<Item>((from, to) => supabase.from("invoice_items").select("*").eq("owner_id", user.id).in("invoice_id", invoiceIds).order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to)) : Promise.resolve([] as Item[]),
    invoiceIds.length ? loadAllPages<Payment>((from, to) => supabase.from("payments").select("*").eq("owner_id", user.id).in("invoice_id", invoiceIds).order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to)) : Promise.resolve([] as Payment[]),
    visitAllPages<Pick<Expense, "amount" | "currency_code">>(
      (from, to) => supabase.from("expenses").select("amount, currency_code").eq("owner_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to),
      (page) => {
        expenseCount += page.length;
        for (const expense of page) expenseTotals.set(expense.currency_code, (expenseTotals.get(expense.currency_code) ?? BigInt(0)) + toMinorUnits(expense.amount));
      },
    ),
  ]);
  const error = invoicesResult.error || clientsResult.error || recentExpensesResult.error || profileResult.error || items === null || payments === null || expenseCountResult === null
    ? "Could not load complete finance records. Try again." : null;
  const completeItems = items ?? [];
  const completePayments = payments ?? [];
  const amounts = new Map<string, { totalMinor: string; paidMinor: string }>();
  for (const item of completeItems) {
    const invoice = amounts.get(item.invoice_id) ?? { totalMinor: "0", paidMinor: "0" };
    invoice.totalMinor = (BigInt(invoice.totalMinor) + toMinorUnits(item.line_total)).toString();
    amounts.set(item.invoice_id, invoice);
  }
  for (const payment of completePayments) {
    const invoice = amounts.get(payment.invoice_id) ?? { totalMinor: "0", paidMinor: "0" };
    invoice.paidMinor = (BigInt(invoice.paidMinor) + toMinorUnits(payment.amount)).toString();
    amounts.set(payment.invoice_id, invoice);
  }
  return {
    invoices: invoices as Invoice[], clients: (clientsResult.data ?? []) as Array<Pick<Client, "id" | "company_name">>,
    expenses: (recentExpensesResult.data ?? []) as Expense[], items: completeItems, payments: completePayments,
    expenseSummary: { count: expenseCount, totals: Object.fromEntries([...expenseTotals].map(([code, total]) => [code, total.toString()])) },
    amounts, currency: profileResult.data?.currency_code ?? "PKR", error,
  };
}
