import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "./robots";

const app = resolve(process.cwd(), "src/app");
const read = (path: string) => readFileSync(resolve(app, path), "utf8");

describe("private AgencyOS app polish", () => {
  it("uses private, non-indexable metadata and distinct titles for core routes", () => {
    const layout = read("layout.tsx");
    expect(layout).toMatch(/title:\s*\{\s*default:/);
    expect(layout).toMatch(/template:\s*"%s \| AgencyOS"/);
    expect(layout).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
    for (const route of ["login", "dashboard", "crm", "clients", "projects", "finance", "website-pages", "automations", "lead-magnets", "settings", "analytics", "business-analytics"]) {
      expect(read(`${route}/page.tsx`), route).toMatch(/export const metadata = \{ title: "[^"]+" \};/);
    }
  });

  it("blocks crawlers without exposing a sitemap", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it("provides branded not-found, loading, and safe retry fallbacks", () => {
    expect(read("not-found.tsx")).toContain("404 / NOT FOUND");
    expect(read("not-found.tsx")).toContain('href="/"');
    expect(read("loading.tsx")).toContain('aria-busy="true"');
    expect(read("../components/BrandedLoader.tsx")).toContain('role="status"');
    const error = read("error.tsx");
    expect(error).toContain("onClick={retry}");
    expect(error).toContain('role="alert"');
    expect(error).toContain('"digest" in error');
    expect(error).not.toContain("error.message");
    expect(error).not.toContain("console.error(error)");
  });

  it("uses the accessible Medivell infinity loader for navigation and dashboard loading", () => {
    const loader = read("../components/BrandedLoader.tsx");
    const styles = read("loading.css");
    expect(loader).toContain("viewBox=\"0 0 120 64\"");
    expect(loader).toContain('role="status" aria-live="polite" aria-atomic="true"');
    expect(read("loading.tsx")).toContain("<BrandedLoader message=");
    expect(read("dashboard/loading.tsx")).toContain("<BrandedLoader message=");
    expect(styles).toContain("@keyframes branded-infinity-flow");
    expect(styles).toContain("@keyframes branded-loader-progress");
    expect(styles).toContain("prefers-reduced-motion:reduce");
  });

  it("uses an app icon that matches the Medivell Labs brand palette", () => {
    const icon = read("icon.svg");
    expect(icon).toContain("#0A0A0A");
    expect(icon).toContain("#FAFBFD");
    expect(icon).toContain("#AA0003");
  });
});
