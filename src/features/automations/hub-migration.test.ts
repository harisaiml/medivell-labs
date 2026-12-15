import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261215105555_workflow_notes_and_assets.sql"), "utf8");

describe("AI Workflows hub migration security", () => {
  it.each(["workflow_notes", "workflow_assets"]) ("enables owner-scoped RLS on %s", (table) => {
    expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    expect(migration).toMatch(new RegExp(`on public\\.${table} for select to authenticated\\s+using \\(\\(select auth\\.uid\\(\\)\\) = owner_id\\)`, "i"));
  });

  it("grants the authenticated owner required Data API access and denies anonymous access", () => {
    expect(migration).toMatch(/revoke all on public\.workflow_notes, public\.workflow_assets from anon, authenticated/i);
    expect(migration).toMatch(/grant select, insert, update, delete on public\.workflow_notes to authenticated/i);
    expect(migration).toMatch(/grant select, insert, delete on public\.workflow_assets to authenticated/i);
  });

  it("keeps the workflow bucket private and owner-scopes every file operation by path", () => {
    expect(migration).toMatch(/'agency-workflow-library',[\s\S]{0,100}'agency-workflow-library',[\s\S]{0,30}false/i);
    expect(migration).toMatch(/file_size_limit, allowed_mime_types\)\s*values\s*\([\s\S]{0,180}false,\s*2000000/i);
    for (const operation of ["select", "insert", "delete"]) {
      expect(migration).toMatch(new RegExp(`on storage\\.objects for ${operation} to authenticated[\\s\\S]*?bucket_id = 'agency-workflow-library'[\\s\\S]*?storage\\.foldername\\(name\\)\\)\\[1\\] = \\(select auth\\.uid\\(\\)\\)::text`, "i"));
    }
    expect(migration).not.toMatch(/bucket_id\s*=\s*'agency-workflow-library'[\s\S]{0,100}true/i);
    expect(migration).not.toMatch(/security definer/i);
  });
});
