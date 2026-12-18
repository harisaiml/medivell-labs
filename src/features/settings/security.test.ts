import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "src/features/settings");
const actions = readFileSync(resolve(root, "actions.ts"), "utf8");
const queries = readFileSync(resolve(root, "queries.ts"), "utf8");
const component = readFileSync(resolve(root, "components/ai-settings.tsx"), "utf8");
const profileActionSource = readFileSync(resolve(root, "actions.ts"), "utf8");
const profileMigration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261212000000_profiles.sql"), "utf8");

describe("AI settings security boundaries", () => {
  it("authenticates writes and derives database ownership from the session", () => {
    expect(actions).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(actions).toMatch(/owner_id:\s*context\.user\.id/);
    expect(actions).not.toMatch(/service_role|serviceRole/i);
  });

  it("returns only provider key presence, never secret values", () => {
    expect(queries).toMatch(/providerKeys[\s\S]+?Boolean\(/);
    expect(component).toMatch(/providerKeys\[provider\]/);
    expect(component).not.toMatch(/password|api.?key.*type=["']password/i);
    expect(queries).not.toMatch(/service_role|serviceRole/i);
  });

  it("updates only the authenticated owner's existing profile row", () => {
    expect(profileActionSource).toMatch(/workspaceProfileSchema\.safeParse/);
    expect(profileActionSource).toMatch(/from\("profiles"\)\.update\([\s\S]+?\.eq\("id", context\.user\.id\)/);
    expect(profileActionSource).not.toMatch(/profiles[\s\S]{0,300}owner_id.*formData/i);
    expect(profileMigration).toMatch(/profiles for update to authenticated[\s\S]{0,160}auth\.uid\(\)\) = id/i);
    expect(profileActionSource).toMatch(/revalidatePath\("\/finance"\)[\s\S]+?revalidatePath\("\/dashboard"\)[\s\S]+?revalidatePath\("\/business-analytics"\)/);
  });
});
