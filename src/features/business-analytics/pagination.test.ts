import { describe, expect, it, vi } from "vitest";
import { BUSINESS_ANALYTICS_PAGE_SIZE, visitAllPages } from "./pagination";

describe("business analytics pagination", () => {
  it("loads all rows across multiple Supabase-sized pages", async () => {
    const rows = Array.from({ length: 2301 }, (_, id) => ({ id }));
    const loadPage = vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }));
    const visited: Array<{ id: number }> = [];
    const result = await visitAllPages(loadPage, (page) => visited.push(...page));
    expect(result).toBe(2301);
    expect(visited).toHaveLength(2301);
    expect(loadPage).toHaveBeenCalledTimes(3);
    expect(loadPage).toHaveBeenNthCalledWith(3, 2000, BUSINESS_ANALYTICS_PAGE_SIZE * 3 - 1);
  });

  it("returns null when a page fails so callers can suppress partial reports", async () => {
    const loadPage = vi.fn(async (from: number) => from === 0
      ? { data: Array.from({ length: BUSINESS_ANALYTICS_PAGE_SIZE }, (_, id) => ({ id })), error: null }
      : { data: null, error: new Error("query failed") });
    expect(await visitAllPages(loadPage, () => undefined)).toBeNull();
    expect(loadPage).toHaveBeenCalledTimes(2);
  });

  it("turns a rejected page request into a report failure", async () => {
    const loadPage = vi.fn(async () => { throw new Error("network unavailable"); });
    expect(await visitAllPages(loadPage, () => undefined)).toBeNull();
  });
});
