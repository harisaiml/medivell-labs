import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261215044852_ai_gateway.sql"), "utf8");
const tables = ["ai_agent_configs", "ai_owner_budgets", "ai_agent_runs", "ai_usage_events", "ai_budget_reservations"];

describe("AI gateway migration security", () => {
  it.each(tables)("enables owner scoped RLS and read access for %s", (table) => {
    expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for (?:all|select) to authenticated[\\s\\S]+?auth\\.uid\\(\\)\\) = owner_id`, "i"));
  });

  it("restricts writes to configuration and narrow authenticated RPCs", () => {
    expect(migration).toMatch(/grant select, insert, update on public\.ai_agent_configs, public\.ai_owner_budgets to authenticated/i);
    expect(migration).toMatch(/grant select on public\.ai_agent_runs, public\.ai_usage_events, public\.ai_budget_reservations to authenticated/i);
    expect(migration).not.toMatch(/grant\s+delete\s+on\s+public\./i);
    expect(migration.match(/security definer/gi)).toHaveLength(5);
    expect(migration.match(/set search_path = ''/gi)).toHaveLength(5);
    expect(migration).toMatch(/pg_advisory_xact_lock/);
    expect(migration).toMatch(/expires_at <= now\(\)/);
    expect(migration).toMatch(/do update set status = 'running'[\s\S]+?where public\.ai_agent_runs\.status = 'queued'/i);
    expect(migration).toMatch(/p_reserved_usd > v_run_limit/);
    expect(migration).toMatch(/least\(p_cost_usd, v_reserved\)/);
  });
});
