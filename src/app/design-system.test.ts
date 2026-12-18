import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const designSystem = readFileSync(resolve(process.cwd(), "src/app/design-system.css"), "utf8");

describe("shared button motion", () => {
  it("animates enabled controls only on hover-capable devices", () => {
    expect(designSystem).toContain("@media(hover:hover)");
    expect(designSystem).toContain("button:not(:disabled):hover");
    expect(designSystem).toContain(".crm-button.primary:not(:disabled):hover");
  });

  it("has a pressed state and leaves disabled controls still", () => {
    expect(designSystem).toContain("button:not(:disabled):active");
    expect(designSystem).toContain("button:disabled");
  });

  it("keeps the reduced-motion override", () => {
    expect(designSystem).toContain("@media(prefers-reduced-motion:reduce)");
  });
});
