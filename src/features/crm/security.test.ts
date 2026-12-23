import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261213000000_sales_crm.sql"), "utf8");
const actions = readFileSync(resolve(process.cwd(), "src/features/crm/actions.ts"), "utf8");
const importForm = readFileSync(resolve(process.cwd(), "src/features/crm/components/lead-import-form.tsx"), "utf8");
const tables = ["leads", "contacts", "deals", "activities", "follow_ups"];

function argumentTypes(statement: string, functionName: string) {
  const start = statement.indexOf(`public.${functionName}(`);
  const open = statement.indexOf("(", start);
  const close = statement.indexOf(")", open);
  return statement.slice(open + 1, close).split(",").map((part) => part.trim().split(/\s+/).at(-1));
}

describe("CRM database security migration", () => {
  it.each(tables)("enables RLS and owner-scoped read access for %s", (table) => {
    expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for select to authenticated\\s+using \\(\\(select auth\\.uid\\(\\)\\) = owner_id\\)`, "i"));
  });

  it("does not grant anonymous or hard-delete access", () => {
    expect(migration).toMatch(/revoke all on public\.leads, public\.contacts, public\.deals, public\.activities, public\.follow_ups from anon, authenticated/i);
    expect(migration).not.toMatch(/grant\s+delete\s+on\s+public\./i);
  });

  it("keeps the lead search vector synchronized without a non-immutable generated expression", () => {
    expect(migration).toMatch(/search_document tsvector not null default ''::tsvector/i);
    expect(migration).toMatch(/create function public\.set_crm_lead_search_document\(\)[\s\S]+?array_to_string\(new\.services_required/i);
    expect(migration).toMatch(/create trigger leads_search_document before insert or update on public\.leads\s+for each row execute function public\.set_crm_lead_search_document\(\)/i);
    expect(migration).toMatch(/revoke all on function public\.set_crm_lead_search_document\(\) from public, anon, authenticated/i);
    expect(migration).not.toMatch(/search_document tsvector generated always as/i);
  });

  it("keeps lead RPCs invoker-scoped and executable only by authenticated owners", () => {
    expect((migration.match(/security invoker/gi) ?? []).length).toBe(2);
    expect(migration).toMatch(/grant execute on function public\.create_crm_lead\([\s\S]+? to authenticated;/i);
    expect(migration).toMatch(/grant execute on function public\.update_crm_lead\([\s\S]+? to authenticated;/i);
  });

  it.each(["create_crm_lead", "update_crm_lead"])("uses matching signatures for %s grants", (name) => {
    const definition = migration.slice(migration.indexOf(`create function public.${name}(`));
    const revoke = migration.slice(migration.indexOf(`revoke all on function public.${name}(`));
    const grant = migration.slice(migration.indexOf(`grant execute on function public.${name}(`));
    expect(argumentTypes(definition, name)).toEqual(argumentTypes(revoke, name));
    expect(argumentTypes(definition, name)).toEqual(argumentTypes(grant, name));
  });

  it("revalidates every imported row with the owner-scoped lead schema and existing CRM RPC", () => {
    const start = actions.indexOf("export async function importLeadsAction(");
    const importAction = actions.slice(start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(importAction).toContain("importLeadRowsSchema.safeParse(submitted)");
    expect(importAction).toContain("leadFormSchema.safeParse");
    expect(importAction).toContain('const context = await authContext()');
    expect(importAction).toContain('context.supabase.rpc("create_crm_lead"');
    expect(importAction).toContain('error.code === "23505" ? "duplicate"');
    expect(importAction).toContain('revalidatePath("/crm")');
    expect(importAction).not.toContain("service_role");
  });

  it("keeps spreadsheet bytes in the browser and requires review before submission", () => {
    expect(importForm).toMatch(/^"use client";/);
    expect(importForm).toContain('accept=".csv,.xlsx');
    expect(importForm).toContain("parseCsv(await file.text())");
    expect(importForm).toContain('import("read-excel-file/browser")');
    expect(importForm).toContain("Column mapping");
    expect(importForm).toContain("Lead import preview");
    expect(importForm).toContain('name="records"');
    expect(importForm).not.toMatch(/<input[^>]*type="file"[^>]*name=/);
  });
});
