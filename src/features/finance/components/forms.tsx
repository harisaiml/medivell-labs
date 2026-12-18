"use client";

import { useActionState } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import { createExpenseAction, createInvoiceAction, markInvoiceSentAction, recordPaymentAction } from "../actions";
import { currencies, expenseCategories, expenseCategoryLabels, paymentMethods, paymentMethodLabels } from "../domain";

type ClientOption = { id: string; company_name: string };

function ActionMessage({ state }: { state: { error: string | null; success: string | null } }) {
  if (state.error) return <p className="finance-form-message error" role="alert">{state.error}</p>;
  if (state.success) return <p className="finance-form-message success" aria-live="polite">{state.success}</p>;
  return null;
}

export function CreateInvoiceForm({ clients, currency }: { clients: ClientOption[]; currency: string }) {
  const [state, action, pending] = useActionState(createInvoiceAction, initialFormActionState);
  return <form action={action} className="finance-form">
    <label>Client<select name="clientId" required defaultValue=""><option value="" disabled>Select a client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.company_name}</option>)}</select></label>
    <label>Line item<input name="itemDescription" required minLength={2} maxLength={240} placeholder="Monthly design retainer" /></label>
    <div className="finance-form-row"><label>Quantity<input name="quantity" type="number" min="0.01" step="0.01" defaultValue="1" required /></label><label>Unit amount<input name="unitAmount" type="number" min="0" step="0.01" required /></label></div>
    <div className="finance-form-row"><label>Currency<select name="currencyCode" defaultValue={currency}>{currencies.map((code) => <option key={code} value={code}>{code}</option>)}</select></label><label>Issued on<input name="issuedOn" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label></div>
    <label>Due on<input name="dueOn" type="date" /></label>
    <label>Notes<textarea name="notes" rows={2} maxLength={2000} placeholder="Optional payment instructions" /></label>
    <button className="crm-button primary" type="submit" disabled={pending || clients.length === 0}>{pending ? "Creating…" : "Create draft invoice"}</button>
    {!clients.length && <p className="finance-form-note">Add a client before creating an invoice.</p>}
    <ActionMessage state={state} />
  </form>;
}

export function MarkInvoiceSentForm({ invoiceId }: { invoiceId: string }) {
  const [state, action, pending] = useActionState(markInvoiceSentAction, initialFormActionState);
  return <form action={action} className="finance-inline-action"><input type="hidden" name="invoiceId" value={invoiceId} /><button type="submit" className="crm-button secondary" disabled={pending}>{pending ? "Updating…" : "Mark sent"}</button><ActionMessage state={state} /></form>;
}

export function RecordPaymentForm({ invoiceId, balance }: { invoiceId: string; balance: string }) {
  const [state, action, pending] = useActionState(recordPaymentAction, initialFormActionState);
  return <form action={action} className="finance-payment-form">
    <input type="hidden" name="invoiceId" value={invoiceId} />
    <label><span className="client-sr-only">Payment amount</span><input name="amount" type="number" min="0.01" max={balance} step="0.01" placeholder="Amount received" required /></label>
    <label><span className="client-sr-only">Payment date</span><input name="paidOn" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
    <label><span className="client-sr-only">Payment method</span><select name="method" defaultValue="bank_transfer">{paymentMethods.map((method) => <option key={method} value={method}>{paymentMethodLabels[method]}</option>)}</select></label>
    <label><span className="client-sr-only">Payment reference</span><input name="reference" maxLength={160} placeholder="Reference (optional)" /></label>
    <button className="crm-button secondary" type="submit" disabled={pending}>{pending ? "Saving…" : "Record payment"}</button><ActionMessage state={state} />
  </form>;
}

export function CreateExpenseForm({ currency }: { currency: string }) {
  const [state, action, pending] = useActionState(createExpenseAction, initialFormActionState);
  return <form action={action} className="finance-form">
    <label>Description<input name="description" required minLength={2} maxLength={240} placeholder="Monthly software subscription" /></label>
    <div className="finance-form-row"><label>Category<select name="category" defaultValue="software">{expenseCategories.map((category) => <option key={category} value={category}>{expenseCategoryLabels[category]}</option>)}</select></label><label>Amount<input name="amount" type="number" min="0.01" step="0.01" required /></label></div>
    <div className="finance-form-row"><label>Currency<select name="currencyCode" defaultValue={currency}>{currencies.map((code) => <option key={code} value={code}>{code}</option>)}</select></label><label>Date<input name="spentOn" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label></div>
    <label>Notes<textarea name="notes" rows={2} maxLength={2000} placeholder="Optional details" /></label>
    <button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Record expense"}</button><ActionMessage state={state} />
  </form>;
}
