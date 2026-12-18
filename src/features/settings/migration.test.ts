import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261215054825_ai_provider_settings.sql"), "utf8");
const researchMigration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261218043616_research_web_search_pricing.sql"), "utf8");
const planningMigration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261218052031_planning_approved_task_batches.sql"), "utf8");
const leadDiscoveryMigration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261218062757_lead_discovery_import.sql"), "utf8");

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

describe("Planning Agent task approval migration", () => {
  it("keeps the payload hash-bound and creates approved tasks in one owner-checked transaction", () => {
    expect(planningMigration).toMatch(/proposal_payload text/i);
    expect(planningMigration).toMatch(/extensions\.digest\(convert_to\(v_approval\.proposal_payload, 'UTF8'\), 'sha256'\)/i);
    expect(planningMigration).toMatch(/where id = p_approval_id and owner_id = v_owner_id for update/i);
    expect(planningMigration).toMatch(/status <> 'approved'/i);
    expect(planningMigration).toMatch(/status = 'executed'/i);
    expect(planningMigration).toMatch(/from public\.projects p where p\.id = v_project_id and p\.owner_id = v_owner_id/i);
    expect(planningMigration).toMatch(/insert into public\.tasks/i);
    expect(planningMigration).toMatch(/security definer\s+set search_path = ''/i);
    expect(planningMigration).toMatch(/revoke all on function public\.apply_approved_task_batch\(uuid\) from public, anon/i);
    expect(planningMigration).toMatch(/grant execute on function public\.apply_approved_task_batch\(uuid\) to authenticated/i);
  });
});

describe("Lead Discovery approved CRM import migration", () => {
  it("locks the owner approval, verifies its digest, serializes duplicate checks, and imports atomically", () => {
    expect(leadDiscoveryMigration).toMatch(/where id = p_approval_id and owner_id = v_owner_id for update/i);
    expect(leadDiscoveryMigration).toMatch(/action_key <> 'lead_discovery\.import'/i);
    expect(leadDiscoveryMigration).toMatch(/extensions\.digest\(convert_to\(v_approval\.proposal_payload/i);
    expect(leadDiscoveryMigration).toMatch(/pg_advisory_xact_lock/i);
    expect(leadDiscoveryMigration).toMatch(/duplicate business detected before import/i);
    expect(leadDiscoveryMigration).toMatch(/insert into public\.leads/i);
    expect(leadDiscoveryMigration).not.toMatch(/insert into public\.contacts/i);
    expect(leadDiscoveryMigration).toMatch(/status = 'executed'/i);
  });

  it("exposes only a fixed-search-path authenticated RPC", () => {
    expect(leadDiscoveryMigration).toMatch(/security definer\s+set search_path = ''/i);
    expect(leadDiscoveryMigration).toMatch(/auth\.uid\(\)/i);
    expect(leadDiscoveryMigration).toMatch(/revoke all on function public\.import_approved_lead_discovery_batch\(uuid\) from public, anon/i);
    expect(leadDiscoveryMigration).toMatch(/grant execute on function public\.import_approved_lead_discovery_batch\(uuid\) to authenticated/i);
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
