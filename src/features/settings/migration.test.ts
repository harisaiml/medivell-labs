import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261215054825_ai_provider_settings.sql"), "utf8");
const researchMigration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261218043616_research_web_search_pricing.sql"), "utf8");

describe("AI provider settings migration", () => {
  it("requires a complete, bounded pricing tuple and verified metadata when enabled", () => {
    expect(migration).toMatch(/ai_agent_configs_pricing_complete_check[\s\S]+?pricing_source_url ~ '\^https:\/\//i);
    expect(migration).toMatch(/pricing_input_micros_per_million is not null[\s\S]+?pricing_output_micros_per_million is not null[\s\S]+?pricing_effective_on is not null[\s\S]+?pricing_source_url is not null[\s\S]+?capability_verified_at is not null/i);
    expect(migration).toMatch(/between 0 and 1000000000/i);
  });

  it("returns owner saved pricing from a locked down function", () => {
    expect(migration).toMatch(/returns table\([\s\S]+?pricing_input_micros_per_million bigint[\s\S]+?pricing_source_url text/i);
    expect(migration).toMatch(/security definer\s+set search_path = ''/i);
    expect(migration).toMatch(/revoke all on function public\.start_ai_run\(text, text\) from public, anon/i);
    expect(migration).toMatch(/grant execute on function public\.start_ai_run\(text, text\) to authenticated/i);
    expect(migration).toMatch(/auth\.uid\(\)/i);
  });
});

describe("research search pricing migration", () => {
  it("adds a bounded nullable search price and returns it only through the owner RPC", () => {
    expect(researchMigration).toMatch(/add column pricing_web_search_micros_per_call bigint/i);
    expect(researchMigration).toMatch(/pricing_web_search_micros_per_call between 0 and 1000000000/i);
    expect(researchMigration).toMatch(/pricing_web_search_micros_per_call bigint/i);
    expect(researchMigration).toMatch(/security definer\s+set search_path = ''/i);
    expect(researchMigration).toMatch(/auth\.uid\(\)/i);
    expect(researchMigration).toMatch(/revoke all on function public\.start_ai_run\(text, text\) from public, anon/i);
  });
});
