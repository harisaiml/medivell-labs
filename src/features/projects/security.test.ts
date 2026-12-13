import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261214000000_project_delivery.sql"), "utf8");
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
});
