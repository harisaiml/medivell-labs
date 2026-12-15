import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const feature = resolve(process.cwd(), "src/features/automations");
const actions = readFileSync(resolve(feature, "hub-actions.ts"), "utf8");
const queries = readFileSync(resolve(feature, "queries.ts"), "utf8");
const download = readFileSync(resolve(process.cwd(), "src/app/automations/files/[assetId]/route.ts"), "utf8");
const component = readFileSync(resolve(feature, "components/ai-workflows.tsx"), "utf8");

describe("AI Workflows hub security", () => {
  it("authenticates every data action and scopes queries to the current owner", () => {
    expect(actions).toMatch(/^"use server";/);
    expect(actions).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(actions.match(/const context = await ownerContext\(\)/g)?.length).toBe(4);
    expect(actions).toMatch(/owner_id: context\.user\.id/);
    expect(actions).toMatch(/\.eq\("owner_id", context\.user\.id\)/);
    expect(queries).toMatch(/^import "server-only";/);
    expect(queries).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(queries).toMatch(/\.eq\("owner_id", user\.id\)/);
    expect(actions + queries).not.toMatch(/service_role|serviceRole/i);
  });

  it("validates upload files and never overwrites or executes them", () => {
    expect(actions).toMatch(/workflowAssetMetadataSchema\.safeParse/);
    expect(actions).toMatch(/fileValue\.size > maxFileSize/);
    expect(actions).toMatch(/workflowFormats\.includes/);
    expect(actions).toMatch(/JSON\.parse\(content\)/);
    expect(actions).toMatch(/upsert:\s*false/);
    expect(component).toMatch(/Files are never imported or executed/);
    expect(component).not.toMatch(/dangerouslySetInnerHTML/);
  });

  it("authorizes downloads before signing a short-lived attachment URL", () => {
    expect(download).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(download).toMatch(/\.eq\("owner_id", user\.id\)/);
    expect(download).toMatch(/createSignedUrl\(asset\.storage_path, 60, \{ download: asset\.original_filename \}\)/);
    expect(download).toMatch(/Cache-Control["']?: "private, no-store"/);
  });
});
