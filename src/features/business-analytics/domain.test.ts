import { describe, expect, it } from "vitest";
import { aggregateBusinessAnalytics, formatMinorCurrency, getReportingPeriod } from "./domain";

describe("business reporting period", () => {
  it("uses the owner's current local date and includes exactly 12 calendar months", () => {
    const period = getReportingPeriod(new Date("2027-01-01T01:00:00.000Z"), "America/Los_Angeles");
    expect(period.timezone).toBe("America/Los_Angeles");
    expect(period.currentDate).toBe("2026-12-31");
    expect(period.startDate).toBe("2026-01-01");
    expect(period.months).toHaveLength(12);
    expect(period.months[0]).toBe("2026-01");
    expect(period.months[11]).toBe("2026-12");
  });

  it("falls back to UTC if the stored timezone is invalid", () => {
    const period = getReportingPeriod(new Date("2027-01-01T01:00:00.000Z"), "not/a-timezone");
    expect(period.timezone).toBe("UTC");
    expect(period.currentDate).toBe("2027-01-01");
    expect(period.startDate).toBe("2026-02-01");
  });
});

describe("business analytics aggregation", () => {
  const period = getReportingPeriod(new Date("2026-06-15T12:00:00Z"), "UTC");

  it("groups current pipeline and cash totals by stage, month, and currency using exact minor units", () => {
    const report = aggregateBusinessAnalytics({
      period,
      deals: [
        { stage: "proposal_sent", amount: 0.1, currency_code: "USD" },
        { stage: "proposal_sent", amount: 0.2, currency_code: "USD" },
        { stage: "won", amount: 1250.5, currency_code: "PKR" },
      ],
      payments: [
        { paid_on: "2026-06-02", amount: 0.1, currency_code: "USD" },
        { paid_on: "2026-06-03", amount: 0.2, currency_code: "USD" },
        { paid_on: "2026-05-20", amount: 150, currency_code: "PKR" },
      ],
      expenses: [
        { spent_on: "2026-06-04", amount: 10.25, currency_code: "USD" },
        { spent_on: "2026-05-21", amount: 25, currency_code: "PKR" },
      ],
    });

    expect(report.pipeline).toEqual([
      { stage: "proposal_sent", currencyCode: "USD", count: 2, amountMinor: "30" },
      { stage: "won", currencyCode: "PKR", count: 1, amountMinor: "125050" },
    ]);
    expect(report.monthly.find((row) => row.month === "2026-06" && row.currencyCode === "USD"))
      .toEqual({ month: "2026-06", currencyCode: "USD", paidMinor: "30", expenseMinor: "1025" });
    expect(report.totals).toEqual([
      { currencyCode: "PKR", paidMinor: "15000", expenseMinor: "2500" },
      { currencyCode: "USD", paidMinor: "30", expenseMinor: "1025" },
    ]);
    expect(report.monthly).toHaveLength(24);
  });

  it("returns clean empty summaries when no business records exist", () => {
    const report = aggregateBusinessAnalytics({ period, deals: [], payments: [], expenses: [] });
    expect(report.pipeline).toEqual([]);
    expect(report.monthly).toEqual([]);
    expect(report.totals).toEqual([]);
  });

  it("rounds database numeric payloads to supported cents before exact aggregation", () => {
    const report = aggregateBusinessAnalytics({
      period,
      deals: [{ stage: "new_lead", amount: 999999999999.99, currency_code: "USD" }],
      payments: [], expenses: [],
    });
    expect(report.pipeline[0]?.amountMinor).toBe("99999999999999");
  });

  it("formats exact minor-unit totals for display", () => {
    expect(formatMinorCurrency(BigInt(123456), "USD")).toContain("1,234.56");
  });
});
