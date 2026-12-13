import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261213020000_client_onboarding.sql"), "utf8");

describe("client onboarding migration security", () => {
  it.each(["clients", "client_onboarding_items"])("enables owner RLS on %s", (table) => {
    expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for select to authenticated\\s+using \\(\\(select auth\\.uid\\(\\)\\) = owner_id\\)`, "i"));
  });

  it("ties source records and checklist items to the same owner", () => {
    expect(migration).toMatch(/foreign key \(lead_id, owner_id\)\s+references public\.leads \(id, owner_id\)/i);
    expect(migration).toMatch(/foreign key \(deal_id, owner_id\)\s+references public\.deals \(id, owner_id\)/i);
    expect(migration).toMatch(/foreign key \(client_id, owner_id\)\s+references public\.clients \(id, owner_id\)/i);
    expect(migration).toMatch(/unique \(lead_id, owner_id\)/i);
  });

  it("revalidates conversion and runs only fixed-path seeding as the authenticated owner", () => {
    expect(migration).toMatch(/d\.stage = 'won' and l\.deleted_at is null/i);
    const seedingFunction = migration.slice(migration.indexOf("create function public.seed_client_onboarding()"), migration.indexOf("create trigger clients_seed_onboarding"));
    expect(seedingFunction).toMatch(/security definer[\s\S]+?set search_path = ''/i);
    expect(seedingFunction).toMatch(/new\.owner_id <> \(select auth\.uid\(\)\)/i);
    expect((migration.match(/security definer/gi) ?? [])).toHaveLength(1);
    expect(migration).toMatch(/revoke all on function public\.seed_client_onboarding\(\) from public, anon, authenticated/i);
    expect(migration).toMatch(/update public\.leads set status = 'converted'/i);
  });

  it("does not grant anonymous, delete, or direct checklist insert access", () => {
    expect(migration).toMatch(/revoke all on public\.clients, public\.client_onboarding_items from anon, authenticated/i);
    expect(migration).not.toMatch(/grant\s+delete\s+on\s+public\./i);
    expect(migration).not.toMatch(/grant\s+(?:select,\s*)?insert\s+on\s+public\.client_onboarding_items/i);
  });
});
