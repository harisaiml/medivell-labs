import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261215000000_finance.sql"), "utf8");
const queries = readFileSync(resolve(process.cwd(), "src/features/finance/queries.ts"), "utf8");
const tables = ["invoices", "invoice_items", "payments", "expenses"];

describe("finance security migration", () => {
  it.each(tables)("enables owner-scoped row security for %s", (table) => {
    expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for select to authenticated\\s+using \\(\\(select auth\\.uid\\(\\)\\) = owner_id\\)`, "i"));
  });
  it("binds invoices, items, and payments to the authenticated owner's records", () => {
    expect(migration).toMatch(/invoices_client_owner_fk foreign key \(client_id, owner_id\)\s+references public\.clients \(id, owner_id\)/i);
    expect(migration).toMatch(/invoice_items_invoice_owner_fk foreign key \(invoice_id, owner_id\)\s+references public\.invoices \(id, owner_id\)/i);
    expect(migration).toMatch(/payments_invoice_owner_fk foreign key \(invoice_id, owner_id\)\s+references public\.invoices \(id, owner_id\)/i);
  });
  it("keeps item and payment writes behind restricted, owner-checked transactional functions and denies hard deletes", () => {
    expect(migration).toMatch(/grant select on public\.invoice_items, public\.payments to authenticated/i);
    expect(migration.match(/security definer/gi)).toHaveLength(3);
    expect(migration.match(/set search_path = ''/gi)).toHaveLength(3);
    expect(migration.match(/if v_owner_id is null then raise exception/gi)).toHaveLength(3);
    expect(migration).toMatch(/revoke all on function public\.create_invoice_with_item[\s\S]+from public, anon/i);
    expect(migration).toMatch(/revoke all on function public\.record_invoice_payment[\s\S]+from public, anon/i);
    expect(migration).toMatch(/grant execute on function public\.mark_invoice_sent[\s\S]+to authenticated/i);
    expect(migration).toMatch(/grant execute on function public\.create_invoice_with_item[\s\S]+to authenticated/i);
    expect(migration).toMatch(/grant execute on function public\.record_invoice_payment[\s\S]+to authenticated/i);
    expect(migration).not.toMatch(/grant\s+delete\s+on\s+public\./i);
    expect(migration).not.toMatch(/security\s+definer[\s\S]{0,120}set search_path\s*=\s*public/i);
  });
  it("loads complete invoice detail only for owned invoices and hides totals on incomplete reads", () => {
    expect(queries).toMatch(/\.eq\("owner_id", user\.id\)[\s\S]*?\.limit\(200\)/);
    expect(queries.match(/\.eq\("owner_id", user\.id\)\.in\("invoice_id", invoiceIds\)/g)).toHaveLength(2);
    expect(queries).toMatch(/loadAllPages<Item>/);
    expect(queries).toMatch(/loadAllPages<Payment>/);
    expect(queries).toMatch(/items === null \|\| payments === null \|\| expenseCountResult === null/);
    expect(queries).toMatch(/visitAllPages<Pick<Expense, "amount" \| "currency_code">>/);
  });
});
