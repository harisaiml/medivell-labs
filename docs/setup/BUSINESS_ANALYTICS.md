# Business analytics

Open **Business Analytics** for an owner-only report using existing CRM and finance records.

- The cash movement report covers the current calendar month and previous 11 months in the workspace timezone. Payments are grouped by `paid_on`; expenses are grouped by `spent_on`.
- The pipeline table groups the current deals by stage and currency. It is a current snapshot because AgencyOS does not retain a stage-transition history.
- Every total stays within its currency. Payments received and expenses recorded are activity summaries, not accrual accounting or operating profit.
- A complete report loads through owner-scoped Supabase queries. If any required query fails, the page shows an error and suppresses partial totals.
- **AI Usage** remains available separately at `/analytics` for AI run costs and safety review.
