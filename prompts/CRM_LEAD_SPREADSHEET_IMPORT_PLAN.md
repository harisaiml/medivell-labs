# CRM Lead Spreadsheet Import Plan

## Goal

Let the owner import many lead records into the Leads tab from CSV or Excel while reviewing how spreadsheet columns become CRM fields before anything is saved.

## Scope

- Add an **Import leads** action to the CRM Leads tab with a local file picker for `.csv` and `.xlsx` files (5 MB maximum, first worksheet, up to 100 data rows).
- Parse CSV locally with a quoted-field-aware parser and XLSX locally with `read-excel-file`; keep the source file on the device and send only mapped lead values to the server.
- Detect common header names automatically, let the owner adjust field mappings, preview rows and validation errors, and require an explicit **Import leads** submit.
- Map all current lead and primary-contact fields: company, contact name/email/phone, website, LinkedIn, Instagram, other social URL, country, location, industry, source, services, status, and notes. Default a blank status to `new`.
- Preserve non-empty spreadsheet columns that do not map to a CRM field by appending their original header and value to Notes, with size validation and a visible preview.
- Validate every row on the server with Zod. Skip and report invalid rows and duplicate contact emails (within the spreadsheet or already stored for this owner); import the remaining valid rows and report inserted/skipped totals and row numbers.
- Validate each server action request with Zod and create each lead through the existing `security invoker` `create_crm_lead` Supabase RPC. Process small concurrent batches; let the existing owner RLS policies and unique contact-email index apply, and report inserted/duplicate/failed rows. This keeps database schema unchanged while each lead and its primary contact remain atomic.
- Add focused parser, validation, action, and security tests; run the full test suite and production build; review upload, row-limit, duplicate, and error handling.
- No Supabase migration is needed because the import uses the existing CRM function and schema.

## Out of scope

No legacy `.xls` files, deal/activity/follow-up import, custom user-defined schema, external file upload/storage, or automatic save before the owner reviews and submits the preview.

## Implementation notes

- Use `read-excel-file` from npm to parse modern XLSX files in the browser; its browser `readSheet` API accepts a local `File`/`Blob`: https://github.com/catamphetamine/read-excel-file.
- Continue to use authenticated server actions and the existing CRM lead field constraints.

## Approval

Approved by the user. Implementation complete. Validation passed: 217 tests, lint, typecheck, production build, and diff checks. No schema migration is needed because imports reuse the existing authenticated CRM RPC. Deployment is pending separate user approval.
