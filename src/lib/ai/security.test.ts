import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "src/lib/ai");
const gateway = readFileSync(resolve(root, "index.ts"), "utf8");
const openAi = readFileSync(resolve(root, "providers/openai.ts"), "utf8");
const gemini = readFileSync(resolve(root, "providers/gemini.ts"), "utf8");
const environment = readFileSync(resolve(root, "env.ts"), "utf8");

describe("AI gateway security boundaries", () => {
  it("marks every provider and environment module server-only", () => {
    expect(gateway).toMatch(/^import "server-only";/);
    expect(openAi).toMatch(/^import "server-only";/);
    expect(gemini).toMatch(/^import "server-only";/);
    expect(environment).toMatch(/^import "server-only";/);
  });

  it("does not contain provider keys or a service-role key", () => {
    for (const content of [gateway, openAi, gemini, environment]) {
      expect(content).not.toMatch(/sk-[A-Za-z0-9]{20,}/);
      expect(content).not.toMatch(/service_role/i);
    }
  });
});
