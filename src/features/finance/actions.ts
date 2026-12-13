"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createExpenseSchema, createInvoiceSchema, recordPaymentSchema } from "./domain";

export type FinanceActionState = { error: string | null; success: string | null };
export const initialFinanceActionState: FinanceActionState = { error: null, success: null };

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function failure(message = "Could not save this change. Review the fields and try again."): FinanceActionState {
  return { error: message, success: null };
}

async function ownerContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

function revalidateFinance() {
  revalidatePath("/finance");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
}

export async function createInvoiceAction(_previous: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = createInvoiceSchema.safeParse({
    clientId: formText(formData, "clientId"), issuedOn: formText(formData, "issuedOn"), dueOn: formText(formData, "dueOn"),
    currencyCode: formText(formData, "currencyCode"), notes: formText(formData, "notes"), itemDescription: formText(formData, "itemDescription"),
    quantity: formText(formData, "quantity"), unitAmount: formText(formData, "unitAmount"),
  });
  if (!parsed.success) return failure("Choose a client and check the invoice details and amounts.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.rpc("create_invoice_with_item", {
    p_client_id: parsed.data.clientId, p_issued_on: parsed.data.issuedOn, p_due_on: parsed.data.dueOn,
    p_currency_code: parsed.data.currencyCode, p_notes: parsed.data.notes, p_item_description: parsed.data.itemDescription,
    p_quantity: parsed.data.quantity, p_unit_amount: parsed.data.unitAmount,
  });
  if (error) return failure("Could not create this invoice. Confirm the client and dates, then try again.");
  revalidateFinance();
  return { error: null, success: "Invoice created as a draft." };
}

export async function markInvoiceSentAction(_previous: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const invoiceId = formText(formData, "invoiceId");
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) return failure("Choose a valid invoice.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { data, error } = await context.supabase.rpc("mark_invoice_sent", { p_invoice_id: invoiceId });
  if (error || !data) return failure("Could not send this invoice. It may already have changed.");
  revalidateFinance();
  return { error: null, success: "Invoice marked as sent." };
}

export async function recordPaymentAction(_previous: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = recordPaymentSchema.safeParse({
    invoiceId: formText(formData, "invoiceId"), amount: formText(formData, "amount"), paidOn: formText(formData, "paidOn"),
    method: formText(formData, "method"), reference: formText(formData, "reference"),
  });
  if (!parsed.success) return failure("Enter a valid payment amount, date, and method.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.rpc("record_invoice_payment", {
    p_invoice_id: parsed.data.invoiceId, p_amount: parsed.data.amount, p_paid_on: parsed.data.paidOn,
    p_method: parsed.data.method, p_reference: parsed.data.reference,
  });
  if (error) return failure("Payment could not be recorded. Check the remaining balance and try again.");
  revalidateFinance();
  return { error: null, success: "Payment recorded." };
}

export async function createExpenseAction(_previous: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = createExpenseSchema.safeParse({
    description: formText(formData, "description"), category: formText(formData, "category"), amount: formText(formData, "amount"),
    currencyCode: formText(formData, "currencyCode"), spentOn: formText(formData, "spentOn"), notes: formText(formData, "notes"),
  });
  if (!parsed.success) return failure("Check the expense description, category, amount, and date.");
  const context = await ownerContext();
  if (!context) return failure("Your session ended. Sign in again to continue.");
  const { error } = await context.supabase.from("expenses").insert({
    owner_id: context.user.id, description: parsed.data.description, category: parsed.data.category,
    amount: parsed.data.amount, currency_code: parsed.data.currencyCode, spent_on: parsed.data.spentOn, notes: parsed.data.notes,
  });
  if (error) return failure("Could not save this expense. Try again.");
  revalidateFinance();
  return { error: null, success: "Expense recorded." };
}
