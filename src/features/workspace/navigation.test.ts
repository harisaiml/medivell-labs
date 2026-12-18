import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isWorkspaceRouteActive } from "./navigation";
import { modules } from "./modules";

const sidebarSource = readFileSync(resolve(process.cwd(), "src/components/workspace/sidebar.tsx"), "utf8");
const sidebarStyles = readFileSync(resolve(process.cwd(), "src/app/design-system.css"), "utf8");

describe("workspace navigation route matching", () => {
  it("marks only the overview route active on the overview page", () => {
    expect(isWorkspaceRouteActive("/dashboard", "/dashboard")).toBe(true);
    expect(isWorkspaceRouteActive("/dashboard/settings", "/dashboard")).toBe(false);
  });

  it("keeps detail pages associated with their parent section", () => {
    expect(isWorkspaceRouteActive("/projects/abc-123", "/projects")).toBe(true);
    expect(isWorkspaceRouteActive("/clients/abc-123", "/clients")).toBe(true);
    expect(isWorkspaceRouteActive("/website-pages", "/website-pages")).toBe(true);
  });

  it("keeps business reports separate from AI usage reports", () => {
    expect(modules).toContainEqual(expect.objectContaining({ href: "/business-analytics", label: "Business Analytics" }));
    expect(modules).toContainEqual(expect.objectContaining({ href: "/analytics", label: "AI Usage" }));
    expect(isWorkspaceRouteActive("/business-analytics", "/analytics")).toBe(false);
    expect(isWorkspaceRouteActive("/business-analytics", "/business-analytics")).toBe(true);
  });

  it("adds Lead Magnets and keeps long desktop navigation vertically scrollable", () => {
    expect(modules).toContainEqual(expect.objectContaining({ href: "/lead-magnets", label: "Lead Magnets" }));
    expect(sidebarSource).toContain('case "lead-magnets"');
    expect(sidebarStyles).toMatch(/\.nav-groups\{[^}]*min-height:0[^}]*overflow-y:auto/);
    expect(sidebarStyles).toMatch(/@media\(max-width:700px\)[\s\S]*?\.nav-groups\{display:flex;[^}]*overflow:auto/);
  });

  it("does not match unrelated route prefixes", () => {
    expect(isWorkspaceRouteActive("/projects-extra", "/projects")).toBe(false);
    expect(isWorkspaceRouteActive("/crm", "/clients")).toBe(false);
  });

  it("exposes the active route through the navigation accessibility state", () => {
    expect(sidebarSource).toContain('aria-current={active ? "page" : undefined}');
    expect(sidebarSource).toContain('aria-label={item.label}');
    expect(sidebarSource).toContain('title={item.label}');
    expect(sidebarSource).toContain('<nav className="nav-groups" aria-label="Main">');
  });
});
