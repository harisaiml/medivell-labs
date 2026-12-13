import { CreateExpenseForm, CreateInvoiceForm, MarkInvoiceSentForm, RecordPaymentForm } from "./forms";
import { expenseCategoryLabels, formatCurrency, invoiceStatusLabels, paymentMethodLabels } from "../domain";
import type { loadFinanceWorkspace } from "../queries";

type Props = Awaited<ReturnType<typeof loadFinanceWorkspace>>;

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function FinanceWorkspace({ invoices, clients, expenses, items, payments, amounts, currency, error }: Props) {
  const clientNames = new Map(clients.map((client) => [client.id, client.company_name]));
  const invoiceLines = new Map<string, typeof items>();
  for (const item of items) invoiceLines.set(item.invoice_id, [...(invoiceLines.get(item.invoice_id) ?? []), item]);
  const invoicePayments = new Map<string, typeof payments>();
  for (const payment of payments) invoicePayments.set(payment.invoice_id, [...(invoicePayments.get(payment.invoice_id) ?? []), payment]);
  const outstandingByCurrency = new Map<string, number>();
  for (const invoice of invoices) {
    const balance = amounts.get(invoice.id) ?? { total: 0, paid: 0 };
    if (invoice.status === "sent") outstandingByCurrency.set(invoice.currency_code, (outstandingByCurrency.get(invoice.currency_code) ?? 0) + Math.max(0, balance.total - balance.paid));
  }
  const totalExpenses = new Map<string, number>();
  for (const expense of expenses) totalExpenses.set(expense.currency_code, (totalExpenses.get(expense.currency_code) ?? 0) + Number(expense.amount));

  return <section className="finance-workspace" aria-labelledby="finance-title">
    <header className="client-page-heading"><div><p className="client-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="finance-title">Finance</h1><p>Track invoices, payments, expenses, and outstanding balances.</p></div><a className="crm-button primary" href="#create-invoice">New invoice <span aria-hidden="true">＋</span></a></header>
    <div className="client-metrics finance-metrics" aria-label="Finance summary">
      <article><span>Draft invoices</span><strong>{invoices.filter((invoice) => invoice.status === "draft").length.toLocaleString()}</strong><small>Not sent yet</small></article>
      <article><span>Open receivables</span><strong>{Array.from(outstandingByCurrency.entries()).map(([code, total]) => formatCurrency(total, code as Parameters<typeof formatCurrency>[1])).join(" · ") || formatCurrency(0, currency as Parameters<typeof formatCurrency>[1])}</strong><small>Grouped by currency</small></article>
      <article><span>Expenses recorded</span><strong>{expenses.length.toLocaleString()}</strong><small>{Array.from(totalExpenses.entries()).map(([code, total]) => formatCurrency(total, code as Parameters<typeof formatCurrency>[1])).join(" · ") || "No expenses yet"}</small></article>
    </div>
    {error && <p className="client-error" role="alert">{error}</p>}

    <div className="finance-layout">
      <section className="client-panel" aria-labelledby="invoice-list-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">BILLING</p><h2 id="invoice-list-title">Invoices</h2></div><span>{invoices.length} recent records</span></div>
        {!invoices.length ? <div className="client-empty">No invoices yet. Create a draft for one of your clients.</div> : <div className="finance-invoice-list">{invoices.map((invoice) => {
          const totals = amounts.get(invoice.id) ?? { total: 0, paid: 0 };
          const balance = Math.max(0, totals.total - totals.paid);
          const paidInFull = totals.total > 0 && balance <= 0;
          const lines = invoiceLines.get(invoice.id) ?? [];
          return <article className="finance-invoice" key={invoice.id}>
            <div className="finance-invoice-top"><div><strong>{invoice.invoice_number}</strong><span>{clientNames.get(invoice.client_id) ?? "Client unavailable"}</span></div><span className={`finance-status status-${paidInFull ? "paid" : invoice.status}`}>{paidInFull ? "Paid" : invoiceStatusLabels[invoice.status]}</span></div>
            <p className="finance-invoice-lines">{lines.map((line) => `${line.description} · ${line.quantity} × ${formatCurrency(Number(line.unit_amount), invoice.currency_code)}`).join("; ")}</p>
            <div className="finance-invoice-meta"><span>Issued {formatDate(invoice.issued_on)}</span><span>Due {invoice.due_on ? formatDate(invoice.due_on) : "Not set"}</span><strong>{formatCurrency(totals.total, invoice.currency_code)}</strong></div>
            <div className="finance-balance">Received {formatCurrency(totals.paid, invoice.currency_code)} <span>·</span> Remaining <strong>{formatCurrency(balance, invoice.currency_code)}</strong></div>
            {invoice.status === "draft" && <MarkInvoiceSentForm invoiceId={invoice.id} />}
            {invoice.status === "sent" && !paidInFull && <RecordPaymentForm invoiceId={invoice.id} balance={balance} />}
            {!!invoicePayments.get(invoice.id)?.length && <details className="finance-payment-history"><summary>Payment history ({invoicePayments.get(invoice.id)!.length})</summary><ul>{invoicePayments.get(invoice.id)!.map((payment) => <li key={payment.id}>{formatDate(payment.paid_on)} · {paymentMethodLabels[payment.method]} · {formatCurrency(Number(payment.amount), invoice.currency_code)}{payment.reference ? ` · ${payment.reference}` : ""}</li>)}</ul></details>}
          </article>;
        })}</div>}
      </section>

      <aside>
        <section id="create-invoice" className="client-panel finance-create-panel" aria-labelledby="create-invoice-title"><div className="client-panel-heading"><div><p className="client-eyebrow">BILLING</p><h2 id="create-invoice-title">Create an invoice</h2></div></div><CreateInvoiceForm clients={clients} currency={currency} /></section>
        <section id="create-expense" className="client-panel finance-create-panel" aria-labelledby="create-expense-title"><div className="client-panel-heading"><div><p className="client-eyebrow">COSTS</p><h2 id="create-expense-title">Record an expense</h2></div></div><CreateExpenseForm currency={currency} /></section>
      </aside>
    </div>

    <section className="client-panel finance-expenses" aria-labelledby="expense-list-title"><div className="client-panel-heading"><div><p className="client-eyebrow">COSTS</p><h2 id="expense-list-title">Recent expenses</h2></div><span>{expenses.length} recent records</span></div>
      {!expenses.length ? <div className="client-empty">No expenses recorded yet.</div> : <div className="crm-table-scroll"><table className="crm-table"><thead><tr><th>Description</th><th>Category</th><th>Date</th><th>Amount</th></tr></thead><tbody>{expenses.map((expense) => <tr key={expense.id}><td><strong>{expense.description}</strong>{expense.notes && <span className="finance-expense-note">{expense.notes}</span>}</td><td>{expenseCategoryLabels[expense.category]}</td><td>{formatDate(expense.spent_on)}</td><td><strong>{formatCurrency(Number(expense.amount), expense.currency_code)}</strong></td></tr>)}</tbody></table></div>}
    </section>
  </section>;
}
