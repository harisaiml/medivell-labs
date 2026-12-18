import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isWorkspaceRouteActive } from "./navigation";

const sidebarSource = readFileSync(resolve(process.cwd(), "src/components/workspace/sidebar.tsx"), "utf8");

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
