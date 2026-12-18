import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { createBusinessAnalyticsAccumulator, getReportingPeriod, toMinorUnits } from "./domain";
import { visitAllPages } from "./pagination";

type Tables = Database["public"]["Tables"];
type Deal = Tables["deals"]["Row"];
type Payment = Tables["payments"]["Row"];
type Expense = Tables["expenses"]["Row"];
type Invoice = Tables["invoices"]["Row"];

const INVOICE_LOOKUP_BATCH = 100;

export async function loadBusinessAnalytics(now = new Date()) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  try {
    const profileResult = await supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle();
    if (profileResult.error) return { report: null, error: "Could not load complete business analytics. Try again." };
    const period = getReportingPeriod(now, profileResult.data?.timezone);
    const report = createBusinessAnalyticsAccumulator(period);
    const paymentTotalsByInvoice = new Map<string, Map<string, bigint>>();
    const invoiceIdSet = new Set<string>();
    const [dealCount, paymentCount, expenseCount] = await Promise.all([
      visitAllPages<Pick<Deal, "stage" | "amount" | "currency_code">>((from, to) => supabase.from("deals")
        .select("stage, amount, currency_code").eq("owner_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to),
      (page) => page.forEach((deal) => report.addDeal(deal))),
      visitAllPages<Pick<Payment, "invoice_id" | "paid_on" | "amount">>((from, to) => supabase.from("payments")
        .select("invoice_id, paid_on, amount").eq("owner_id", user.id).gte("paid_on", period.startDate).lte("paid_on", period.currentDate)
        .order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to),
      (page) => {
        for (const payment of page) {
          invoiceIdSet.add(payment.invoice_id);
          const month = payment.paid_on.slice(0, 7);
          const invoiceTotals = paymentTotalsByInvoice.get(payment.invoice_id) ?? new Map<string, bigint>();
          invoiceTotals.set(month, (invoiceTotals.get(month) ?? BigInt(0)) + toMinorUnits(payment.amount));
          paymentTotalsByInvoice.set(payment.invoice_id, invoiceTotals);
        }
      }),
      visitAllPages<Pick<Expense, "spent_on" | "amount" | "currency_code">>((from, to) => supabase.from("expenses")
        .select("spent_on, amount, currency_code").eq("owner_id", user.id).gte("spent_on", period.startDate).lte("spent_on", period.currentDate)
        .order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to),
      (page) => page.forEach((expense) => report.addExpense(expense))),
    ]);
    if (dealCount === null || paymentCount === null || expenseCount === null) return { report: null, error: "Could not load complete business analytics. Try again." };

    const invoiceIds = [...invoiceIdSet];
    const invoiceCurrencies = new Map<string, Invoice["currency_code"]>();
    for (let offset = 0; offset < invoiceIds.length; offset += INVOICE_LOOKUP_BATCH) {
      const batch = invoiceIds.slice(offset, offset + INVOICE_LOOKUP_BATCH);
      const { data, error } = await supabase.from("invoices").select("id, currency_code").eq("owner_id", user.id).in("id", batch);
      if (error || !data) return { report: null, error: "Could not load complete business analytics. Try again." };
      for (const invoice of data) invoiceCurrencies.set(invoice.id, invoice.currency_code);
    }
    if (invoiceCurrencies.size !== invoiceIds.length) return { report: null, error: "Could not load complete business analytics. Try again." };

    for (const invoiceId of invoiceIds) {
      const currencyCode = invoiceCurrencies.get(invoiceId);
      if (!currencyCode) return { report: null, error: "Could not load complete business analytics. Try again." };
      for (const [month, amountMinor] of paymentTotalsByInvoice.get(invoiceId) ?? []) report.addPaymentMinor(month, currencyCode, amountMinor);
    }
    return { report: report.finish(), error: null };
  } catch {
    return { report: null, error: "Could not load complete business analytics. Try again." };
  }
}
