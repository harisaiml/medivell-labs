import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "src/features/settings");
const actions = readFileSync(resolve(root, "actions.ts"), "utf8");
const queries = readFileSync(resolve(root, "queries.ts"), "utf8");
const component = readFileSync(resolve(root, "components/ai-settings.tsx"), "utf8");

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
});
