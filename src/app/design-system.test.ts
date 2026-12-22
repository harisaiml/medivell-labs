import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const designSystem = readFileSync(resolve(process.cwd(), "src/app/design-system.css"), "utf8");
const ambientMotion = readFileSync(resolve(process.cwd(), "src/app/ambient-motion.css"), "utf8");
const globals = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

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

  it("adds restrained motion and reflective tiles to the dashboard hero", () => {
    expect(designSystem).toContain(".executive-hero::after");
    expect(designSystem).toContain(".executive-metric-card::before");
    expect(designSystem).toContain("backdrop-filter:blur(12px)");
    expect(globals).toContain('@import "./ambient-motion.css"');
    expect(ambientMotion).toContain("@keyframes hero-orbit-breathe");
    expect(ambientMotion).toContain("@keyframes hero-signal-drift");
    expect(ambientMotion).toContain("@keyframes metric-glass-sheen");
    expect(ambientMotion).toContain(".executive-dashboard .executive-metric-card:hover{transform:none!important}");
    expect(ambientMotion).toContain("@media(prefers-reduced-motion:reduce)");
  });
});
