# Sales CRM

CRM is at `/crm` after the owner signs in.

- **Leads**: add and edit company/contact details, industry, source, services, status, links, location, and notes. Search company details and filter by status or source. Use Previous/Next for matching pages.
- **Sales pipeline**: add an opportunity with an amount and currency. Change stages from the accessible stage selector in the board or table. Totals remain grouped by currency.
- **Activities & follow-ups**: record calls, emails, meetings, or notes. Schedule reminders in your browser's local time and mark them complete.
- **CSV export**: exports every lead matching the current search and filters, including primary contact details. The export is limited to 10,000 rows per request; narrow filters if needed.
- **Lead Discovery**: the AI workspace may import owner-approved business-only leads with public evidence notes. No contact is created automatically; add a contact yourself only after verifying it.

Apply the `20261213000000_sales_crm.sql` migration before using CRM. Contact email is optional but must be unique across Medivell Labs leads when provided.
