import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261215071202_executive_dashboard_summary.sql"), "utf8");

describe("executive dashboard summary migration", () => {
  it("uses a read-only invoker function with a fixed search path and authenticated execute grant", () => {
    expect(migration).toMatch(/function public\.get_executive_dashboard\(\)[\s\S]+?security invoker[\s\S]+?set search_path = ''/i);
    expect(migration).toMatch(/auth\.uid\(\)/i);
    expect(migration).toMatch(/revoke all on function public\.get_executive_dashboard\(\) from public, anon, authenticated/i);
    expect(migration).toMatch(/grant execute on function public\.get_executive_dashboard\(\) to authenticated/i);
    expect(migration).not.toMatch(/security definer|\b(insert|update|delete)\s+into\b/i);
  });

  it("filters business queries to the current owner and groups monetary totals by currency", () => {
    expect(migration).toMatch(/d\.owner_id = v_owner_id[\s\S]+?group by d\.currency_code/i);
    expect(migration).toMatch(/p\.owner_id = v_owner_id[\s\S]+?group by i\.currency_code/i);
    expect(migration).toMatch(/i\.owner_id = v_owner_id and i\.status = 'sent'/i);
    expect(migration).toMatch(/f\.owner_id = v_owner_id[\s\S]+?l\.deleted_at is null/i);
    expect(migration).toMatch(/payments_owner_paid_date_invoice_idx/);
  });

  it("uses the profile timezone for business date, month, and due-today boundaries", () => {
    expect(migration).toMatch(/v_business_date := \(now\(\) at time zone v_timezone\)::date/i);
    expect(migration).toMatch(/date_trunc\('month', v_business_date::timestamp\)/i);
    expect(migration).toMatch(/\(v_business_date \+ 1\)::timestamp at time zone v_timezone/i);
  });
});
