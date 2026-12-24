# VSL / Sales Ops

Open **VSL / Sales Ops** in the workspace sidebar to keep sales essentials in a private library.

Create an entry with a title, type, optional notes and labels. Choose a web link for Loom, Drive or another HTTP/HTTPS resource, or upload a supported document up to 20 MB. Documents are stored privately in Supabase Storage. External links open in a new tab and are not synced.

Use **Manage labels** to create or rename reusable labels. Renaming a label updates its name wherever it is used. Search and filter the latest 200 entries by type or label. Open an entry’s edit section to change its details or labels. Removing an entry also removes its stored document.

The library uses the `agency-sales-ops` private bucket and the tables created by `20261224054940_sales_ops_library.sql`. Apply the migration before using the page. The library does not sync external files, publish documents or collect signatures.
