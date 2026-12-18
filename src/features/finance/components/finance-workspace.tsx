import { CreateExpenseForm, CreateInvoiceForm, MarkInvoiceSentForm, RecordPaymentForm } from "./forms";
import { addMinorUnits, expenseCategoryLabels, formatMinorUnits, invoiceStatusLabels, paymentMethodLabels, toMinorUnits } from "../domain";
import type { loadFinanceWorkspace } from "../queries";

type Props = Awaited<ReturnType<typeof loadFinanceWorkspace>>;

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function FinanceWorkspace({ invoices, clients, expenses, items, payments, amounts, currency, error }: Props) {
  if (error) return <section className="finance-workspace" aria-labelledby="finance-title">
    <header className="client-page-heading"><div><p className="client-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="finance-title">Finance</h1><p>Track invoices, payments, expenses, and outstanding balances.</p></div></header>
    <p className="client-error" role="alert">{error}</p>
    <p>Invoice and expense details are hidden until all finance records load successfully.</p>
  </section>;

  const clientNames = new Map(clients.map((client) => [client.id, client.company_name]));
  const invoiceLines = new Map<string, typeof items>();
  for (const item of items) invoiceLines.set(item.invoice_id, [...(invoiceLines.get(item.invoice_id) ?? []), item]);
  const invoicePayments = new Map<string, typeof payments>();
  for (const payment of payments) invoicePayments.set(payment.invoice_id, [...(invoicePayments.get(payment.invoice_id) ?? []), payment]);
  const outstandingByCurrency = new Map<string, bigint>();
  for (const invoice of invoices) {
    const amount = amounts.get(invoice.id) ?? { total: BigInt(0), paid: BigInt(0) };
    const balance = amount.total > amount.paid ? amount.total - amount.paid : BigInt(0);
    if (invoice.status === "sent") outstandingByCurrency.set(invoice.currency_code,
      addMinorUnits(outstandingByCurrency.get(invoice.currency_code) ?? BigInt(0), balance));
  }
  const totalExpenses = new Map<string, bigint>();
  for (const expense of expenses) totalExpenses.set(expense.currency_code,
    addMinorUnits(totalExpenses.get(expense.currency_code) ?? BigInt(0), toMinorUnits(expense.amount)));

  return <section className="finance-workspace" aria-labelledby="finance-title">
    <header className="client-page-heading"><div><p className="client-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="finance-title">Finance</h1><p>Track invoices, payments, expenses, and outstanding balances.</p></div><a className="crm-button primary" href="#create-invoice">New invoice <span aria-hidden="true">＋</span></a></header>
    <div className="client-metrics finance-metrics" aria-label="Finance summary">
      <article><span>Draft invoices</span><strong>{invoices.filter((invoice) => invoice.status === "draft").length.toLocaleString()}</strong><small>In the latest 200 invoices</small></article>
      <article><span>Open receivables</span><strong>{Array.from(outstandingByCurrency.entries()).map(([code, total]) => formatMinorUnits(total, code as Parameters<typeof formatMinorUnits>[1])).join(" · ") || formatMinorUnits(BigInt(0), currency as Parameters<typeof formatMinorUnits>[1])}</strong><small>Latest 200 invoices · grouped by currency</small></article>
      <article><span>Expenses in view</span><strong>{expenses.length.toLocaleString()}</strong><small>Latest 200 · {Array.from(totalExpenses.entries()).map(([code, total]) => formatMinorUnits(total, code as Parameters<typeof formatMinorUnits>[1])).join(" · ") || "no expenses yet"}</small></article>
    </div>

    <div className="finance-layout">
      <section className="client-panel" aria-labelledby="invoice-list-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">BILLING</p><h2 id="invoice-list-title">Invoices</h2></div><span>Showing {invoices.length} · up to 200 newest</span></div>
        {!invoices.length ? <div className="client-empty">No invoices yet. Create a draft for one of your clients.</div> : <div className="finance-invoice-list">{invoices.map((invoice) => {
          const totals = amounts.get(invoice.id) ?? { total: BigInt(0), paid: BigInt(0) };
          const balance = totals.total > totals.paid ? totals.total - totals.paid : BigInt(0);
          const paidInFull = totals.total > BigInt(0) && balance === BigInt(0);
          const lines = invoiceLines.get(invoice.id) ?? [];
          return <article className="finance-invoice" key={invoice.id}>
            <div className="finance-invoice-top"><div><strong>{invoice.invoice_number}</strong><span>{clientNames.get(invoice.client_id) ?? "Client unavailable"}</span></div><span className={`finance-status status-${paidInFull ? "paid" : invoice.status}`}>{paidInFull ? "Paid" : invoiceStatusLabels[invoice.status]}</span></div>
            <p className="finance-invoice-lines">{lines.map((line) => `${line.description} · ${line.quantity} × ${formatMinorUnits(toMinorUnits(line.unit_amount), invoice.currency_code)}`).join("; ")}</p>
            <div className="finance-invoice-meta"><span>Issued {formatDate(invoice.issued_on)}</span><span>Due {invoice.due_on ? formatDate(invoice.due_on) : "Not set"}</span><strong>{formatMinorUnits(totals.total, invoice.currency_code)}</strong></div>
            <div className="finance-balance">Received {formatMinorUnits(totals.paid, invoice.currency_code)} <span>·</span> Remaining <strong>{formatMinorUnits(balance, invoice.currency_code)}</strong></div>
            {invoice.status === "draft" && <MarkInvoiceSentForm invoiceId={invoice.id} />}
            {invoice.status === "sent" && !paidInFull && <RecordPaymentForm invoiceId={invoice.id} balance={Number(balance) / 100} />}
            {!!invoicePayments.get(invoice.id)?.length && <details className="finance-payment-history"><summary>Payment history ({invoicePayments.get(invoice.id)!.length})</summary><ul>{invoicePayments.get(invoice.id)!.map((payment) => <li key={payment.id}>{formatDate(payment.paid_on)} · {paymentMethodLabels[payment.method]} · {formatMinorUnits(toMinorUnits(payment.amount), invoice.currency_code)}{payment.reference ? ` · ${payment.reference}` : ""}</li>)}</ul></details>}
          </article>;
        })}</div>}
      </section>

      <aside>
        <section id="create-invoice" className="client-panel finance-create-panel" aria-labelledby="create-invoice-title"><div className="client-panel-heading"><div><p className="client-eyebrow">BILLING</p><h2 id="create-invoice-title">Create an invoice</h2></div></div><CreateInvoiceForm clients={clients} currency={currency} /></section>
        <section id="create-expense" className="client-panel finance-create-panel" aria-labelledby="create-expense-title"><div className="client-panel-heading"><div><p className="client-eyebrow">COSTS</p><h2 id="create-expense-title">Record an expense</h2></div></div><CreateExpenseForm currency={currency} /></section>
      </aside>
    </div>

    <section className="client-panel finance-expenses" aria-labelledby="expense-list-title"><div className="client-panel-heading"><div><p className="client-eyebrow">COSTS</p><h2 id="expense-list-title">Recent expenses</h2></div><span>Showing {expenses.length} · up to 200 newest</span></div>
      {!expenses.length ? <div className="client-empty">No expenses recorded yet.</div> : <div className="crm-table-scroll"><table className="crm-table"><thead><tr><th>Description</th><th>Category</th><th>Date</th><th>Amount</th></tr></thead><tbody>{expenses.map((expense) => <tr key={expense.id}><td><strong>{expense.description}</strong>{expense.notes && <span className="finance-expense-note">{expense.notes}</span>}</td><td>{expenseCategoryLabels[expense.category]}</td><td>{formatDate(expense.spent_on)}</td><td><strong>{formatMinorUnits(toMinorUnits(expense.amount), expense.currency_code)}</strong></td></tr>)}</tbody></table></div>}
    </section>
  </section>;
}
