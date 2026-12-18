import { describe, expect, it } from "vitest";
import { readAllPages } from "./pagination";

describe("finance result pagination", () => {
  it("continues through every page, including when the API returns fewer rows than requested", async () => {
    const records = Array.from({ length: 550 }, (_, index) => index);
    const calls: Array<[number, number]> = [];
    const result = await readAllPages<number>(async (from, to) => {
      calls.push([from, to]);
      return { data: records.slice(from, Math.min(to + 1, from + 200)), count: records.length, error: null };
    });

    expect(result).toEqual({ data: records, error: null });
    expect(calls.map(([from]) => from)).toEqual([0, 200, 400]);
  });

  it("does not return partial rows when a later page fails", async () => {
    const result = await readAllPages<number>(async (from) => from === 0
      ? { data: [1, 2], count: 3, error: null }
      : { data: null, count: null, error: { message: "database error" } });

    expect(result.data).toEqual([]);
    expect(result.error?.message).toBe("database error");
  });

  it("fails closed when a count is unavailable or pagination stops early", async () => {
    const missingCount = await readAllPages<number>(async () => ({ data: [1], count: null, error: null }));
    const emptyPage = await readAllPages<number>(async (from) => from === 0
      ? { data: [1], count: 2, error: null }
      : { data: [], count: 2, error: null });

    expect(missingCount.data).toEqual([]);
    expect(missingCount.error).not.toBeNull();
    expect(emptyPage.data).toEqual([]);
    expect(emptyPage.error).not.toBeNull();
  });
});
