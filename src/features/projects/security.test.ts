import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261214000000_project_delivery.sql"), "utf8");
const templateMigration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261218122755_project_templates.sql"), "utf8");
const tables = ["projects", "project_milestones", "tasks"];

describe("project delivery security migration", () => {
  it.each(tables)("enables owner-scoped row security for %s", (table) => {
    expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for select to authenticated\\s+using \\(\\(select auth\\.uid\\(\\)\\) = owner_id\\)`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for insert to authenticated\\s+with check \\(\\(select auth\\.uid\\(\\)\\) = owner_id\\)`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for update to authenticated`, "i"));
  });

  it("enforces client, project, and milestone ownership through composite foreign keys", () => {
    expect(migration).toMatch(/projects_client_owner_fk foreign key \(client_id, owner_id\)\s+references public\.clients \(id, owner_id\)/i);
    expect(migration).toMatch(/project_milestones_project_owner_fk foreign key \(project_id, owner_id\)\s+references public\.projects \(id, owner_id\)/i);
    expect(migration).toMatch(/tasks_project_owner_fk foreign key \(project_id, owner_id\)\s+references public\.projects \(id, owner_id\)/i);
    expect(migration).toMatch(/tasks_milestone_project_owner_fk foreign key \(milestone_id, project_id, owner_id\)\s+references public\.project_milestones \(id, project_id, owner_id\)/i);
  });

  it("does not grant hard deletes or security-definer functions", () => {
    expect(migration).toMatch(/revoke all on public\.projects, public\.project_milestones, public\.tasks from anon, authenticated/i);
    expect(migration).toMatch(/grant select, insert, update on public\.projects, public\.project_milestones, public\.tasks to authenticated/i);
    expect(migration).not.toMatch(/grant\s+delete\s+on\s+public\./i);
    expect(migration).not.toMatch(/security\s+definer/i);
  });

  it("creates projects and fixed template checklists through an owner-scoped invoker RPC", () => {
    expect(templateMigration).toMatch(/create or replace function public\.create_project_from_template/i);
    expect(templateMigration).toMatch(/security invoker\s+set search_path = ''/i);
    expect(templateMigration).toMatch(/select auth\.uid\(\)/i);
    expect(templateMigration).toMatch(/c\.id = p_client_id and c\.owner_id = v_owner_id/i);
    expect(templateMigration).toMatch(/when 'website_landing_page'/i);
    expect(templateMigration).toMatch(/when 'brand_identity'/i);
    expect(templateMigration).toMatch(/when 'ai_workflow_delivery'/i);
    expect(templateMigration).toMatch(/insert into public\.project_milestones/i);
    expect(templateMigration).toMatch(/insert into public\.tasks/i);
    expect(templateMigration).toMatch(/revoke all on function public\.create_project_from_template\([^;]+ from public, anon, authenticated/i);
    expect(templateMigration).toMatch(/grant execute on function public\.create_project_from_template\([^;]+ to authenticated/i);
    expect(templateMigration).not.toMatch(/security\s+definer/i);
  });
});
