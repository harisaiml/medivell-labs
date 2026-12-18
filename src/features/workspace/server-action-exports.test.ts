import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith(".ts") || path.endsWith(".tsx") ? [path] : [];
  });
}

describe("Next.js Server Action module exports", () => {
  it("keeps runtime exports of use-server modules to async functions", () => {
    const actionFiles = sourceFiles(resolve(process.cwd(), "src")).filter((path) =>
      /^\s*["']use server["'];/m.test(readFileSync(path, "utf8")),
    );

    expect(actionFiles.length).toBeGreaterThan(0);
    for (const path of actionFiles) {
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(/^\s*export\s+(?!(?:async\s+function|type|interface)\b)(?:const|let|var|class|function|default)\b/m);
    }
  });
});
