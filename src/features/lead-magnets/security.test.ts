import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isLeadMagnetFormat, leadMagnetContentTypes, leadMagnetFormats, leadMagnetMetadataSchema, maxLeadMagnetFileSize } from "./domain";

const feature = resolve(process.cwd(), "src/features/lead-magnets");
const actions = readFileSync(resolve(feature, "actions.ts"), "utf8");
const queries = readFileSync(resolve(feature, "queries.ts"), "utf8");
const download = readFileSync(resolve(process.cwd(), "src/app/lead-magnets/files/[assetId]/route.ts"), "utf8");

describe("Lead Magnets security", () => {
  it("uses an explicit bounded format allowlist and validates metadata", () => {
    expect(leadMagnetFormats).toContain("pdf");
    expect(leadMagnetFormats).toContain("docx");
    expect(leadMagnetFormats).toContain("xlsx");
    expect(leadMagnetFormats).toContain("pptx");
    expect(leadMagnetFormats).toContain("png");
    expect(isLeadMagnetFormat("pdf")).toBe(true);
    expect(isLeadMagnetFormat("exe")).toBe(false);
    expect(leadMagnetMetadataSchema.safeParse({ title: "  Guide  ", description: "" }).success).toBe(true);
    expect(leadMagnetMetadataSchema.safeParse({ title: "", description: "" }).success).toBe(false);
    expect(maxLeadMagnetFileSize).toBe(20_000_000);
    expect(Object.values(leadMagnetContentTypes)).not.toContain("image/svg+xml");
    expect(actions).toMatch(/fileValue\.size > maxLeadMagnetFileSize/);
    expect(actions).toMatch(/fileValue\.type !== contentType/);
    expect(actions).toMatch(/upsert:\s*false/);
  });

  it("authenticates reads and mutations and scopes every record to the owner", () => {
    expect(actions).toMatch(/^"use server";/);
    expect(actions.match(/const context = await ownerContext\(\)/g)?.length).toBe(2);
    expect(actions).toMatch(/owner_id: context\.user\.id/);
    expect(actions).toMatch(/\.eq\("owner_id", context\.user\.id\)/);
    expect(queries).toMatch(/^import "server-only";/);
    expect(queries).toMatch(/\.eq\("owner_id", user\.id\)/);
    expect(actions + queries).not.toMatch(/service_role|serviceRole/i);
  });

  it("authorizes downloads before signing a short-lived attachment URL", () => {
    expect(download).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(download).toMatch(/\.eq\("owner_id", user\.id\)/);
    expect(download).toMatch(/createSignedUrl\(asset\.storage_path, 60, \{ download: asset\.original_filename \}\)/);
    expect(download).toMatch(/Cache-Control["']?: "private, no-store"/);
  });
});
