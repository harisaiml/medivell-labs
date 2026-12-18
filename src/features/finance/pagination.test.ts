import { describe, expect, it, vi } from "vitest";
import { FINANCE_PAGE_SIZE, loadAllPages } from "./pagination";

describe("finance pagination", () => {
  it("loads every page beyond the former 2,000-row cap", async () => {
    const rows = Array.from({ length: 2501 }, (_, id) => ({ id }));
    const loadPage = vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }));
    const result = await loadAllPages(loadPage);
    expect(result).toHaveLength(2501);
    expect(loadPage).toHaveBeenCalledTimes(3);
    expect(loadPage).toHaveBeenNthCalledWith(3, FINANCE_PAGE_SIZE * 2, FINANCE_PAGE_SIZE * 3 - 1);
  });

  it("stops and returns null on a failed page instead of treating partial rows as complete", async () => {
    const loadPage = vi.fn(async (from: number) => from === 0
      ? { data: Array.from({ length: FINANCE_PAGE_SIZE }, (_, id) => ({ id })), error: null }
      : { data: null, error: new Error("query failed") });
    expect(await loadAllPages(loadPage)).toBeNull();
    expect(loadPage).toHaveBeenCalledTimes(2);
  });
});
