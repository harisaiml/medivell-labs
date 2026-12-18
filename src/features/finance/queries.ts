import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { aggregateInvoiceAmounts } from "./domain";
import { readAllPages } from "./pagination";

type Tables = Database["public"]["Tables"];
type Invoice = Tables["invoices"]["Row"];
type Item = Tables["invoice_items"]["Row"];
type Payment = Tables["payments"]["Row"];
type Expense = Tables["expenses"]["Row"];
type Client = Tables["clients"]["Row"];
type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

const invoiceIdBatchSize = 50;

function batches<T>(values: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

async function loadInvoiceItems(supabase: SupabaseServerClient, ownerId: string, invoiceIds: string[]) {
  const results = await Promise.all(batches(invoiceIds, invoiceIdBatchSize).map((ids) => readAllPages<Item>((from, to) =>
    supabase.from("invoice_items").select("*", { count: "exact" }).eq("owner_id", ownerId)
      .in("invoice_id", ids).order("invoice_id").order("created_at").order("id").range(from, to))));
  const failed = results.find((result) => result.error);
  return failed
    ? { data: [] as Item[], error: failed.error }
    : { data: results.flatMap((result) => result.data), error: null };
}

async function loadInvoicePayments(supabase: SupabaseServerClient, ownerId: string, invoiceIds: string[]) {
  const results = await Promise.all(batches(invoiceIds, invoiceIdBatchSize).map((ids) => readAllPages<Payment>((from, to) =>
    supabase.from("payments").select("*", { count: "exact" }).eq("owner_id", ownerId)
      .in("invoice_id", ids).order("created_at").order("id").range(from, to))));
  const failed = results.find((result) => result.error);
  const data = failed ? [] : results.flatMap((result) => result.data);
  return {
    data: data.sort((left, right) => right.paid_on.localeCompare(left.paid_on)
      || right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id)),
    error: failed?.error ?? null,
  };
}

export async function loadFinanceWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [invoicesResult, clientsResult, expensesResult, profileResult] = await Promise.all([
    supabase.from("invoices").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("clients").select("id, company_name").eq("owner_id", user.id).order("company_name").limit(1000),
    supabase.from("expenses").select("*").eq("owner_id", user.id).order("spent_on", { ascending: false }).limit(200),
    supabase.from("profiles").select("currency_code").eq("id", user.id).maybeSingle(),
  ]);
  const invoices = invoicesResult.data ?? [];
  const invoiceIds = invoices.map((invoice) => invoice.id);
  const [itemsResult, paymentsResult] = await Promise.all([
    loadInvoiceItems(supabase, user.id, invoiceIds),
    loadInvoicePayments(supabase, user.id, invoiceIds),
  ]);
  const error = invoicesResult.error || clientsResult.error || expensesResult.error || profileResult.error
    || itemsResult.error || paymentsResult.error
    ? "Could not load all finance records. Balances are hidden until the data can be loaded completely. Refresh to try again." : null;
  const items = itemsResult.data;
  const payments = paymentsResult.data;
  const amounts = error ? new Map<string, { total: bigint; paid: bigint }>() : aggregateInvoiceAmounts(items, payments);

  return {
    invoices: invoices as Invoice[], clients: (clientsResult.data ?? []) as Array<Pick<Client, "id" | "company_name">>,
    expenses: (expensesResult.data ?? []) as Expense[], items: items as Item[], payments: payments as Payment[],
    amounts, currency: profileResult.data?.currency_code ?? "PKR", error,
  };
}
