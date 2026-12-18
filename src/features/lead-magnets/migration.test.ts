import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261218140134_lead_magnets.sql"), "utf8");

describe("Lead Magnets migration security", () => {
  it("enables owner-scoped RLS and gives no anonymous table access", () => {
    expect(migration).toMatch(/alter table public\.lead_magnets enable row level security/i);
    for (const operation of ["select", "insert", "delete"]) {
      expect(migration).toMatch(new RegExp(`on public\\.lead_magnets for ${operation} to authenticated`, "i"));
    }
    expect(migration).toMatch(/revoke all on public\.lead_magnets from anon, authenticated/i);
    expect(migration).toMatch(/grant select, insert, delete on public\.lead_magnets to authenticated/i);
  });

  it("keeps files private and restricts storage operations to the owner folder", () => {
    expect(migration).toMatch(/'agency-lead-magnets',[\s\S]{0,80}false,[\s\S]{0,30}20000000/i);
    for (const operation of ["select", "insert", "delete"]) {
      expect(migration).toMatch(new RegExp(`on storage\\.objects for ${operation} to authenticated[\\s\\S]*?bucket_id = 'agency-lead-magnets'[\\s\\S]*?storage\\.foldername\\(name\\)\\)\\[1\\] = \\(select auth\\.uid\\(\\)\\)::text`, "i"));
    }
    expect(migration).not.toMatch(/bucket_id\s*=\s*'agency-lead-magnets'[\s\S]{0,100}true/i);
  });
});
