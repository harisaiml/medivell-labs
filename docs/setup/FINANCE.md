# Finance

Apply `supabase/migrations/20261215000000_finance.sql` after project delivery.

## Invoices

- Open **Finance** and create a draft invoice for an existing client.
- Each invoice starts with one line item; quantity and unit amount determine its total.
- Choose a supported currency (PKR, USD, GBP, AUD, or CAD), issue date, and optional due date.
- Choose **Mark sent** before recording a payment. Payment entries are manual records only; AgencyOS does not charge cards or connect a payment gateway.
- Record partial payments over time. The database serializes invoice payment updates and rejects amounts above the remaining balance.
- Invoice status shows **Paid** when recorded payments meet the invoice total. Draft and sent status are stored; paid is derived from item and payment records.

## Expenses

Record each expense with its category, amount, currency, and date. Summary totals are grouped by currency; AgencyOS never adds unlike currencies together.

Finance data is private to the authenticated workspace owner. The UI displays the 200 most recent invoices and expenses, and current client names up to 1,000 records. For those invoices, all line items and payment history are fetched in pages and summed using exact minor-unit arithmetic. Expense totals and count cover all owner expenses; the table shows the 200 most recent records. If any required page fails, finance totals and records are hidden and an error is shown rather than presenting partial values. There is no hard-delete action in this phase.
