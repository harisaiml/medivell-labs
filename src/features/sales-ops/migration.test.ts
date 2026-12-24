import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261224054940_sales_ops_library.sql"), "utf8");
describe("Sales Ops migration", () => {
  it("creates the library, labels, assignments and private storage", () => {
    for (const table of ["sales_ops_entries", "sales_ops_labels", "sales_ops_entry_labels"]) {
      expect(migration).toContain(`create table public.${table}`);
    }
    expect(migration).toContain("'agency-sales-ops', 'agency-sales-ops', false");
    expect(migration).toContain("create function public.save_sales_ops_entry");
  });
});
