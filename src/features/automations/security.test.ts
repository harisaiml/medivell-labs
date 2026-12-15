import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const feature = resolve(process.cwd(), "src/features/automations");
const query = readFileSync(resolve(feature, "queries.ts"), "utf8");
const client = readFileSync(resolve(feature, "n8n-client.ts"), "utf8");
const page = readFileSync(resolve(process.cwd(), "src/app/automations/page.tsx"), "utf8");

describe("AI Workflows security", () => {
  it("requires an authenticated owner before reading n8n", () => {
    expect(query).toMatch(/^import "server-only";/);
    expect(query).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(query.indexOf("supabase.auth.getUser()")).toBeLessThan(query.indexOf("loadN8nActivity(config)"));
    expect(query).toMatch(/redirect\("\/login"\)/);
  });

  it("keeps the API client server-only and prevents mutation or execution payloads", () => {
    expect(client).toMatch(/^import "server-only";/);
    expect(client).toMatch(/includeData=false/);
    expect(client).not.toMatch(/method:\s*["'](POST|PUT|PATCH|DELETE)["']/i);
    expect(page).not.toMatch(/"use client"/);
    expect(query).not.toMatch(/service_role|serviceRole/i);
  });
});
