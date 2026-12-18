import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261218040051_website_pages.sql"), "utf8");
const actions = readFileSync(resolve(process.cwd(), "src/features/website-pages/actions.ts"), "utf8");
const queries = readFileSync(resolve(process.cwd(), "src/features/website-pages/queries.ts"), "utf8");
const workspace = readFileSync(resolve(process.cwd(), "src/features/website-pages/components/website-pages.tsx"), "utf8");

describe("website pages access controls", () => {
  it("enables RLS and restricts reads, creates, and updates to authenticated owners", () => {
    expect(migration).toMatch(/alter table public\.website_pages enable row level security/i);
    expect(migration).toMatch(/for select to authenticated\s+using \(\(select auth\.uid\(\)\) = owner_id\)/i);
    expect(migration).toMatch(/for insert to authenticated\s+with check \(\(select auth\.uid\(\)\) = owner_id\)/i);
    expect(migration).toMatch(/for update to authenticated\s+using \(\(select auth\.uid\(\)\) = owner_id\) with check \(\(select auth\.uid\(\)\) = owner_id\)/i);
    expect(migration).toMatch(/revoke all on public\.website_pages from anon, authenticated/i);
    expect(migration).toMatch(/grant select, insert, update on public\.website_pages to authenticated/i);
    expect(migration).not.toMatch(/grant\s+delete/i);
  });

  it("authenticates every mutation and scopes record changes to the session owner", () => {
    expect(actions.match(/await ownerContext\(\)/g)).toHaveLength(3);
    expect(actions).toMatch(/auth\.getUser\(\)/);
    expect(actions).toMatch(/owner_id: context\.user\.id/);
    expect(actions.match(/\.eq\("owner_id", context\.user\.id\)/g)).toHaveLength(2);
    expect(actions).toMatch(/safeParse/);
    expect(queries).toMatch(/if \(!user\) redirect\("\/login"\)/);
    expect(queries).toMatch(/\.eq\("owner_id", user\.id\)/);
  });

  it("opens only safe external links in an isolated browsing context", () => {
    expect(workspace).toMatch(/isSafeWebsiteUrl\(pageRecord\.url\)/);
    expect(workspace).toMatch(/target="_blank" rel="noopener noreferrer"/);
  });
});
